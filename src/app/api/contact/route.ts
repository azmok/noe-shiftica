import { NextResponse } from 'next/server';
import { Resend } from 'resend';

const resend = new Resend(process.env.RESEND_API_KEY || 're_dummy_key_for_build_bypass');

// Abuse limits. This endpoint is public and sends mail from our own domain (including an
// auto-reply to whatever address is submitted), so every value is length-capped, escaped
// before it goes into the HTML body, and callers are rate-limited per IP.
const MAX_BODY_BYTES = 50_000;
const LIMITS = { name: 100, email: 254, message: 5000, budget: 100, timeline: 100, answer: 300 } as const;
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const RATE_LIMIT_MAX = 5;
// Per container (Cloud Run may run several), so this is a speed bump, not a hard quota.
const recentSubmissions = new Map<string, number[]>();

const EMAIL_RE = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[^\s@<>()[\]\\,;:"]+$/;

function escapeHtml(value: string): string {
    return value
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

/** Optional string field: trimmed and capped, '' when absent or not a string. */
const text = (value: unknown, max: number): string =>
    typeof value === 'string' ? value.trim().slice(0, max) : '';

/** Escaped for HTML, with line breaks kept. */
const html = (value: string): string => escapeHtml(value).replace(/\r?\n/g, '<br>');

function clientIp(request: Request): string | null {
    const forwarded = request.headers.get('x-forwarded-for');
    if (forwarded) return forwarded.split(',')[0].trim() || null;
    return request.headers.get('x-real-ip');
}

function isRateLimited(ip: string, now = Date.now()): boolean {
    const recent = (recentSubmissions.get(ip) ?? []).filter((t) => now - t < RATE_LIMIT_WINDOW_MS);
    if (recent.length >= RATE_LIMIT_MAX) {
        recentSubmissions.set(ip, recent);
        return true;
    }
    recent.push(now);
    recentSubmissions.set(ip, recent);
    // Keep the map from growing without bound.
    if (recentSubmissions.size > 5000) {
        for (const [key, times] of recentSubmissions) {
            if (times.every((t) => now - t >= RATE_LIMIT_WINDOW_MS)) recentSubmissions.delete(key);
        }
    }
    return false;
}

export async function POST(request: Request) {
    try {
        const ip = clientIp(request);
        if (ip && isRateLimited(ip)) {
            return NextResponse.json(
                { error: '短時間に送信が続いています。時間をおいて再度お試しください。' },
                { status: 429 }
            );
        }

        const raw = await request.text();
        if (raw.length > MAX_BODY_BYTES) {
            return NextResponse.json({ error: '送信内容が大きすぎます。' }, { status: 413 });
        }
        const body = JSON.parse(raw || '{}') ?? {};

        const name = text(body.name, LIMITS.name);
        const email = text(body.email, LIMITS.email);
        const message = text(body.message, LIMITS.message);
        const budget = text(body.budget, LIMITS.budget);
        const timeline = text(body.timeline, LIMITS.timeline);
        const hearingData = body.hearingData;

        if (!name || !email || !message) {
            return NextResponse.json(
                { error: '必要項目（お名前、メールアドレス、ご相談内容）が入力されていません。' },
                { status: 400 }
            );
        }
        if (!EMAIL_RE.test(email)) {
            return NextResponse.json({ error: 'メールアドレスの形式が正しくありません。' }, { status: 400 });
        }

        let hearingTextAdmin = '';
        let hearingTextCustomer = '';

        if (hearingData && typeof hearingData === 'object' && hearingData.data && typeof hearingData.data === 'object') {
            const data = hearingData.data as Record<string, unknown>;
            const subData = (hearingData.subData && typeof hearingData.subData === 'object' ? hearingData.subData : {}) as Record<string, unknown>;
            const qMap: Record<string, string> = {
                'q1': 'ビジネスジャンル',
                'q2': 'Webサイトを作る目的',
                'q3': '主なターゲット',
                'q4': 'サイトに欲しい強み',
                'q5': 'サイトの雰囲気',
                'q6': 'ビジュアルのメイン',
                'q7': '参考サイトイメージ',
                'q8': 'ページ数のイメージ',
                'q9': 'コンテンツの更新頻度',
                'q10': '必要な機能',
                'q11': 'ドメイン・サーバーの準備',
                'q12': '制作予算のイメージ',
                'q13': '公開希望の時期',
                'q14': '素材の準備状況'
            };
            const formatAnswers = (ans: unknown, qId: string) => {
                if (!Array.isArray(ans) || !ans.length) return '未回答';
                const subs = (subData[qId] && typeof subData[qId] === 'object' ? subData[qId] : {}) as Record<string, unknown>;
                return ans.slice(0, 30).map((a) => {
                    const answer = text(a, LIMITS.answer);
                    const subText = text(subs[answer], LIMITS.answer);
                    return `・${html(answer)}${subText ? ` (${html(subText)})` : ''}`;
                }).join('<br>');
            };
            const hearingRows = Object.keys(qMap).map((qId, index) => {
                const ansStr = formatAnswers(data[qId], qId);
                return `<p style="margin-bottom:8px"><strong>Q${index + 1}. ${qMap[qId]}:</strong><br>${ansStr}</p>`;
            }).join('');

            hearingTextAdmin = `
        <br><hr>
        <h3>📊 添付されたヒアリングシートの内容</h3>
        ${hearingRows}
      `;
            hearingTextCustomer = `
        <br><hr>
        <h3>📊 以下のヒアリングシート内容も同時に受け付けました</h3>
        ${hearingRows}
      `;
        }

        const contactEmail = process.env.CONTACT_EMAIL || 'info@noe-shiftica.com';
        // Subjects are plain text; strip control characters so nothing can break the header.
        const subjectName = name.replace(/[\x00-\x1f\x7f]/g, ' ');

        // 1. お客様への自動返信メール
        const { error: customerError } = await resend.emails.send({
            from: 'Noe Shiftica <info@noe-shiftica.com>',
            to: [email],
            subject: '【Noe Shiftica】お問い合わせを受け付けました',
            html: `
        <p>${html(name)} 様</p>
        <p>お問い合わせありがとうございます。<br>以下の内容で承りました。現在処理中ですので、Noe Shifticaからのメールが近日中に届きます。今しばらくお待ちください。</p>
        <hr>
        <p><strong>ご相談内容:</strong><br>${html(message)}</p>
        <p><strong>ご予算感:</strong> ${html(budget || '未定')}</p>
        <p><strong>公開希望時期:</strong> ${html(timeline || '未定')}</p>
        <hr>
        ${hearingTextCustomer}
        <p>引き続きよろしくお願いいたします。</p>
        <p>Noe Shiftica</p>
      `,
        });

        if (customerError) {
            console.error('Resend Error (Customer Email):', customerError);
            return NextResponse.json({ error: '自動返信メールの送信に失敗しました。' }, { status: 500 });
        }

        // 2. 管理者への通知メール
        const { error: adminError } = await resend.emails.send({
            from: 'Noe Shiftica <info@noe-shiftica.com>',
            to: [contactEmail],
            subject: `【新規お問い合わせ】${subjectName} 様より`,
            html: `
        <p>新規のお問い合わせがありました。</p>
        <hr>
        <p><strong>お名前:</strong> ${html(name)}</p>
        <p><strong>メールアドレス:</strong> ${html(email)}</p>
        <p><strong>ご相談内容:</strong><br>${html(message)}</p>
        <p><strong>ご予算感:</strong> ${html(budget)}</p>
        <p><strong>公開希望時期:</strong> ${html(timeline)}</p>
        <hr>
        ${hearingTextAdmin}
      `,
        });

        if (adminError) {
            console.error('Resend Error (Admin Email):', adminError);
            return NextResponse.json({ error: '管理者宛の通知メールの送信に失敗しました。' }, { status: 500 });
        }

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error('Contact form error:', error);
        return NextResponse.json(
            { error: '送信中にエラーが発生しました。時間をおいて再度お試しください。' },
            { status: 500 }
        );
    }
}
