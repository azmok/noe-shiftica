import React from "react"
import { Post } from "@/payload-types"
import { RichText, JSXConvertersFunction } from "@payloadcms/richtext-lexical/react"
import Link from "next/link"
import { GcsImage } from "@/lib/GcsImage"
import { withOriginalImageLink } from "@/plugins/originalImageLink/converter"
import { withVideoEmbed } from "@/plugins/videoEmbed/converter"
import { calculateReadingTime } from "@/lib/calculateReadingTime"
import { HtmlEmbedBlock } from "@/plugins/html-file-manager/components/HtmlEmbedBlock"
import { ArticleCustomAssets } from "@/plugins/customAssets/ArticleCustomAssets"
import { displayedUpdate } from "@/plugins/revisedDate"
import { ChapterReader } from "@/plugins/chapterReader"
import { interTight } from "@/plugins/chapterReader/fonts"
import { HeroDuotoneFilters } from "@/plugins/chapterReader/HeroDuotone"
import { headingWithAnchor } from "@/plugins/articleToc/headingConverter"
import { extractHeadings } from "@/plugins/articleToc/headings"
import { isMarkdownMode } from "@/plugins/markdownPostManager"
import { renderMarkdownArticle, type MarkdownMedia } from "@/plugins/markdownPostManager/render"
import { MarkdownBody } from "@/plugins/markdownPostManager/MarkdownBody"
import { TwitterEmbedLoader } from "@/plugins/twitterEmbed/TwitterEmbedLoader"
import { hasTwitterEmbed } from "@/plugins/twitterEmbed/hasTwitterEmbed"
import { toInternalHref } from "@/lib/articleLinks"
import Prism from "prismjs"

// Load Prism Tomorrow theme and required language grammars
import "prismjs/themes/prism-tomorrow.css"
import "prismjs/components/prism-typescript"
import "prismjs/components/prism-bash"
import "prismjs/components/prism-json"
import "prismjs/components/prism-sql"
import "prismjs/components/prism-python"
import { ArticleTransition } from "@/plugins/cardTransition"
import { JournalWave } from "@/plugins/journalWave"

// Hero renders up to the 7xl container (~1216px; 2x on Retina), so it must not use the
// 800px `medium` variant. Must be listed in next.config.ts `images.qualities`.
const HERO_QUALITY = 90
const HERO_SIZES = "(min-width: 1280px) 1200px, 100vw"

// Date+time formatting in JST. The site is Japan-facing and the hosting runtime
// is UTC, so we pin the timezone to Asia/Tokyo to show correct local時刻.
const fmtDateTimeJst = (value: string): string =>
    new Date(value).toLocaleString('ja-JP', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'Asia/Tokyo',
    })

// Date-only variant for the editor-set 更新日 (revisedAt), e.g. "2026年10月26日".
const fmtDateJst = (value: string): string =>
    new Date(value).toLocaleDateString('ja-JP', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        timeZone: 'Asia/Tokyo',
    })

// Lexical text nodes carry inline styling (color / font-size / gradient) in a
// `style` CSS string, written by the textStyle toolbar via $patchStyleText.
// Payload's default text JSX converter only renders `format` flags (bold,
// italic, …) and DROPS `node.style`, so font colors and sizes never reach the
// published article or the live preview. Convert that CSS string into a React
// style object so the styling survives rendering.
const cssStringToStyleObject = (css: string): React.CSSProperties => {
    const style: Record<string, string> = {}
    for (const decl of css.split(';')) {
        const idx = decl.indexOf(':')
        if (idx === -1) continue
        const prop = decl.slice(0, idx).trim()
        const value = decl.slice(idx + 1).trim()
        if (!prop || !value) continue
        // kebab-case → camelCase, preserving vendor prefixes
        // (e.g. -webkit-background-clip → WebkitBackgroundClip)
        const key = prop.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase())
        style[key] = value
    }
    return style as React.CSSProperties
}

// SVG <symbol>/<linearGradient> definition blocks (aria-hidden, width:0
// height:0 — pure icon defs referenced elsewhere via <use href="#...">)
// only need to exist once per page. This component renders the article
// body TWICE (a mobile <article> and a desktop <article>, toggled by CSS),
// so a defs block coming from Markdown import duplicates every id in the
// DOM. Browsers resolve fill="url(#id)" to the FIRST matching element in
// document order — the mobile tree renders first and sits under
// display:none, so any icon using a gradient fill (vs. a plain
// fill="currentColor" path) silently fails to paint. Detect these blocks,
// skip them in the (duplicated) article body, and render them once,
// up front, instead — see extractSvgDefs below.
const isSvgDefsBlock = (code: string): boolean =>
    /^\s*<svg\b[^>]*\baria-hidden=/i.test(code) && /<(symbol|lineargradient)\b/i.test(code)

const extractSvgDefs = (content: unknown): string[] => {
    const defs: string[] = []
    const walk = (node: any) => {
        if (!node) return
        if (
            node.type === 'block' &&
            node.fields?.blockType === 'code-block' &&
            node.fields?.renderAsHtml &&
            typeof node.fields.code === 'string' &&
            isSvgDefsBlock(node.fields.code)
        ) {
            defs.push(node.fields.code)
        }
        if (Array.isArray(node.children)) node.children.forEach(walk)
    }
    walk((content as any)?.root)
    return defs
}

// Payload renders body links as plain <a>, so links to other articles reloaded the whole
// page. Same-site links (not opening a new tab) use next/link for client-side navigation.
const asSiteLink = (rendered: React.ReactNode): React.ReactNode => {
    if (!React.isValidElement<React.AnchorHTMLAttributes<HTMLAnchorElement>>(rendered)) return rendered
    const { href, target, children } = rendered.props
    const internalHref = target ? null : toInternalHref(href)
    return internalHref ? <Link href={internalHref}>{children}</Link> : rendered
}

const customConverters: JSXConvertersFunction = ({ defaultConverters }) => ({
    ...defaultConverters,
    link: (args) => asSiteLink(typeof defaultConverters.link === 'function' ? defaultConverters.link(args) : null),
    autolink: (args) => asSiteLink(typeof defaultConverters.autolink === 'function' ? defaultConverters.autolink(args) : null),
    // Body images open their original (full-size) file in a new tab
    // Videos play inline; images open their original in a new tab
    upload: withVideoEmbed(withOriginalImageLink(defaultConverters.upload)),
    // Re-apply inline text styling (color / font-size / gradient) that the
    // default text converter drops. We let the default converter handle the
    // format flags (bold/italic/…), then wrap its output in a styled <span>.
    text: (args: any) => {
        const rendered = (defaultConverters as any).text(args)
        const style: string | undefined = args?.node?.style
        if (!style || !style.trim()) return rendered
        return <span style={cssStringToStyleObject(style)}>{rendered}</span>
    },
    // Handle standard Lexical code nodes (type: 'code') just in case
    code: ({ node }: { node: any }) => {
        const codeText = node.children?.map((c: any) => c.text).join("") || "";
        const language = node.language || 'javascript';
        
        // Highlight logic via Prism
        const grammar = Prism.languages[language] || Prism.languages.plaintext;
        const highlightedHtml = Prism.highlight(codeText, grammar, language);

        return (
            <div className="relative my-8 group">
                <div className="overflow-hidden border border-white/[0.08] rounded-2xl bg-[#0d0f14] shadow-2xl transition-all duration-300 group-hover:border-white/[0.15] group-hover:shadow-[0_8px_30px_rgb(0,0,0,0.4)]">
                    {/* Titlebar mimicking a real IDE / editor window */}
                    <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/[0.05] bg-[#090b0e] select-none">
                        {/* Mac window dots */}
                        <div className="flex space-x-2">
                            <div className="w-3.5 h-3.5 rounded-full bg-[#ff5f56]/80 transition-colors duration-200 hover:bg-[#ff5f56]" />
                            <div className="w-3.5 h-3.5 rounded-full bg-[#ffbd2e]/80 transition-colors duration-200 hover:bg-[#ffbd2e]" />
                            <div className="w-3.5 h-3.5 rounded-full bg-[#27c93f]/80 transition-colors duration-200 hover:bg-[#27c93f]" />
                        </div>
                        
                        {/* Language Badge */}
                        <div className="text-[10px] font-semibold text-[#E2FF3D] bg-[#E2FF3D]/10 border border-[#E2FF3D]/20 px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                            Standard Code
                        </div>
                    </div>
                    
                    {/* Code container */}
                    <pre tabIndex={0} className="p-6 overflow-x-auto text-[13px] leading-relaxed font-mono text-slate-100 bg-[#0d0f14] selection:bg-[#E2FF3D]/20 scrollbar-thin scrollbar-thumb-white/10">
                        <code 
                            className={`block whitespace-pre language-${language}`}
                            dangerouslySetInnerHTML={{ __html: highlightedHtml }}
                        />
                    </pre>
                </div>
            </div>
        );
    },
    blocks: {
        'code-block': ({ node }: { node: any }) => {
            const fields = node.fields || {}
            const langNames: Record<string, string> = {
                javascript: 'JavaScript',
                typescript: 'TypeScript',
                html: 'HTML',
                css: 'CSS',
                python: 'Python',
                bash: 'Bash',
                json: 'JSON',
                sql: 'SQL',
                plaintext: 'Plain Text',
            }

            const rawCode = fields.code || '';
            const rawLang = fields.language || 'javascript';

            if (fields.renderAsHtml) {
                // Rendered once, up front (see extractSvgDefs) instead of
                // here — this converter runs inside both the mobile and
                // desktop RichText trees, which would duplicate every
                // symbol/gradient id.
                if (isSvgDefsBlock(rawCode)) return null
                return <div dangerouslySetInnerHTML={{ __html: rawCode }} />
            }

            const grammar = Prism.languages[rawLang] || Prism.languages.plaintext;
            const highlightedHtml = Prism.highlight(rawCode, grammar, rawLang);

            return (
                <div className="relative my-8 group">
                    <div className="overflow-hidden border border-white/[0.08] rounded-2xl bg-[#0d0f14] shadow-2xl transition-all duration-300 group-hover:border-white/[0.15] group-hover:shadow-[0_8px_30px_rgb(0,0,0,0.4)]">
                        {/* Titlebar mimicking a real IDE / editor window */}
                        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/[0.05] bg-[#090b0e] select-none">
                            {/* Mac window dots */}
                            <div className="flex space-x-2">
                                <div className="w-3 h-3 rounded-full bg-[#ff5f56]/80 transition-colors duration-200 hover:bg-[#ff5f56]" />
                                <div className="w-3 h-3 rounded-full bg-[#ffbd2e]/80 transition-colors duration-200 hover:bg-[#ffbd2e]" />
                                <div className="w-3 h-3 rounded-full bg-[#27c93f]/80 transition-colors duration-200 hover:bg-[#27c93f]" />
                            </div>
                            
                            {/* Language Badge */}
                            <div className="text-[10px] font-semibold text-[#E2FF3D] bg-[#E2FF3D]/10 border border-[#E2FF3D]/20 px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                                {langNames[rawLang] || rawLang}
                            </div>
                        </div>
                        
                        {/* Code container */}
                        <pre tabIndex={0} className="p-6 overflow-x-auto text-[13px] leading-relaxed font-mono text-slate-100 bg-[#0d0f14] selection:bg-[#E2FF3D]/20 scrollbar-thin scrollbar-thumb-white/10">
                            <code 
                                className={`block whitespace-pre language-${rawLang}`}
                                dangerouslySetInnerHTML={{ __html: highlightedHtml }}
                            />
                        </pre>
                    </div>
                </div>
            )
        },
    },
})

// Article body converters plus heading anchors (articleToc plugin).
const withHeadingAnchors = (idByNode: WeakMap<object, string>, withIds: boolean): JSXConvertersFunction => (args) => ({
    ...customConverters(args),
    heading: headingWithAnchor(idByNode, withIds),
})

export const PostArticle: React.FC<{
    post: Post
    isPreview?: boolean
    prevPost?: Pick<Post, 'slug' | 'title'> | null
    nextPost?: Pick<Post, 'slug' | 'title'> | null
    basePath?: string
    /** Poster Kit art (data URL) for a post without a hero picture (posterArt plugin) */
    fallbackArt?: string | null
}> = ({ post, isPreview, prevPost, nextPost, basePath = '/blog', fallbackArt }) => {
    const htmlBodyHtml: string = (post as any).htmlEmbed?.bodyHtml || ''
    const readingTime =
        (post as any).readingTime ||
        calculateReadingTime(post.content) + calculateReadingTime(htmlBodyHtml) ||
        1
    const scopeId = `article-${post.id}`
    const lastUpdate = displayedUpdate(post)
    const svgDefs = extractSvgDefs(post.content)
    // renderMode === 'markdown' の記事は、Lexical ではなく markdownSource をそのまま HTML にして出す。
    // 本文はモバイル用・デスクトップ用の2回描画されるので、id を持つのはモバイル側だけ（Lexical と同じ方針）。
    // 目次は Markdown 側の見出しから作る（<div> の中の見出しは Lexical 側では目次から漏れるため）。
    const mdPost = post as typeof post & { renderMode?: string | null; markdownSource?: string | null; markdownMedia?: unknown }
    const mdMode = isMarkdownMode(mdPost)
    const mdMedia = (mdPost.markdownMedia ?? {}) as MarkdownMedia
    const mdBody = mdMode ? renderMarkdownArticle(mdPost.markdownSource ?? '', mdMedia, { ids: true }) : null
    const { headings, idByNode } = mdBody ? { headings: mdBody.headings, idByNode: new WeakMap<object, string>() } : extractHeadings(post.content)
    const bodyConverters = withHeadingAnchors(idByNode, true)
    // Chapter reader (chapterReader plugin): one page per h2, h3s listed in its TOC.
    const readerHeadings = headings
        .filter((h) => h.level === 2 || h.level === 3)
        .map(({ id, text, level }) => ({ id, text, level }))
    const chapterCount = readerHeadings.filter((h) => h.level === 2).length
    const firstNode = (post.content as { root?: { children?: { type?: string; tag?: string }[] } } | null)?.root?.children?.[0]
    const hasIntroGuess = mdBody
        ? !/^\s*##\s/.test(mdPost.markdownSource ?? '')
        : !!firstNode && !(firstNode.type === 'heading' && firstNode.tag === 'h2')
    const firstH2 = readerHeadings.find((h) => h.level === 2)
    const startHref = hasIntroGuess || !firstH2 ? '#intro' : `#${firstH2.id}`
    const sectionLabel = basePath === '/dev' ? 'Dev' : 'Journal'
    // Journal wave (#005): the General reader only, never the live preview.
    const waveOn = basePath === '/blog' && !isPreview

    return (
        <main id="article-page" className="article-page grow w-full md:max-w-7xl mx-auto md:px-4 sm:px-6 lg:px-8 pt-0 md:pt-6 pb-20 md:pb-32 relative z-10">
            {/* Card ⇄ article morph from the Layered Journal (cardTransition plugin). First, so it runs before the hero paints. */}
            <ArticleTransition />
            {/* Article → next article through one line (journalWave plugin, General /blog only). */}
            {waveOn && (
                <JournalWave
                    slug={post.slug ?? ''}
                    basePath={basePath}
                    next={nextPost?.slug ? { href: `${basePath}/${nextPost.slug}`, title: nextPost.title ?? '' } : null}
                />
            )}
            {svgDefs.map((html, i) => (
                <div key={i} dangerouslySetInnerHTML={{ __html: html }} />
            ))}
            {/* 記事ページの上書き CSS（正本：noe-posts/_assets/md/article.css）。全セレクタに #article-page が付いているので、
                サイトの CSS より強く、ナビとフッターには効かない。markdownPostManager プラグインの README 参照 */}
            {/* eslint-disable-next-line @next/next/no-css-tags -- 記事ページだけで読む上書き CSS。React 19 の precedence で head に集約される */}
            <link rel="stylesheet" href="/md-assets/md/article.scoped.css" precedence="article-overrides" />
            <ArticleCustomAssets scopeId={scopeId} css={(post as any).customCss} js={(post as any).customJs} />
            {hasTwitterEmbed(post.content) && <TwitterEmbedLoader />}
            {isPreview && (
                <div className="mb-8 p-4 bg-yellow-100 border-l-4 border-yellow-500 text-yellow-700 rounded-r-xl neu-flat mx-4 mt-6 md:mx-0 md:mt-0">
                    <p className="font-bold">Preview Mode</p>
                    <p className="text-sm">You are viewing a draft version of this post with live updates enabled.</p>
                </div>
            )}

            <div id={scopeId} className={`cr ${interTight.variable}`} data-cr-mode="all">
                {/* Page 1 (cover): hero + title + meta + lead. The chapter reader (chapterReader plugin)
                    turns the rest into pages, one per h2; without JS everything is shown in order. */}
                {/* Page 1 (cover): the hero band (Editorial Studio / Article Editor): title, lead, meta and
                    the hero photo as "アップロード画像のみ" (duotone in the primary). The chapter reader
                    (chapterReader plugin) turns the rest into pages, one per h2; without JS everything is shown. */}
                <HeroDuotoneFilters />
                <header className="cr-cover">
                    <div className="cr-wrap cr-g12">
                        <p className="cr-kicker">
                            <Link href={basePath}>Noe Shiftica <span>{sectionLabel}</span></Link>
                        </p>
                        <hgroup className="cr-hg">
                            <h1 data-slot="title" className="article-title cr-title">{post.title}</h1>
                            {post.description && (
                                <p data-slot="description" className="cr-lead">{post.description}</p>
                            )}
                        </hgroup>
                        {/* Meta row as in the Article Editor (公開・著者・読了・分類) */}
                        <dl data-slot="meta" className="article-meta cr-meta">
                            {post.publishedAt && <div><dt>公開</dt><dd><time dateTime={post.publishedAt}>{fmtDateJst(post.publishedAt)}</time></dd></div>}
                            {lastUpdate && (
                                <div><dt>最終更新</dt><dd>{lastUpdate.dateOnly ? fmtDateJst(lastUpdate.value) : fmtDateTimeJst(lastUpdate.value)}</dd></div>
                            )}
                            <div><dt>著者</dt><dd>Noe Shiftica</dd></div>
                            {readingTime > 0 && <div><dt>読了</dt><dd>約{readingTime}分</dd></div>}
                            <div><dt>分類</dt><dd>{basePath === '/dev' ? 'Dev' : 'Blog'}</dd></div>
                        </dl>
                        {/* Hero under the meta, the whole picture at its own aspect ratio (never cropped,
                            Azuma 2026-12-20). Posts without one get Poster Kit art (posterArt plugin). */}
                        {(() => {
                            const img = post.heroImage || post.coverImage
                            if (img && typeof img === 'object' && 'url' in img && img.url) {
                                const ratio = img.width && img.height ? `${img.width} / ${img.height}` : '16 / 9'
                                return (
                                    <figure data-slot="hero" className="article-hero cr-hero cr-poster" data-lj-hero={post.slug} style={{ aspectRatio: ratio }}>
                                        {/* Original through next/image (not the 800px `medium`): the
                                            optimizer serves a width matched to the screen/DPR as WebP. */}
                                        <GcsImage
                                            src={img.url}
                                            alt={post.title}
                                            priority
                                            quality={HERO_QUALITY}
                                            sizes={HERO_SIZES}
                                            objectFit="contain"
                                            className="w-full h-full"
                                        />
                                    </figure>
                                )
                            }
                            return fallbackArt ? (
                                <figure data-slot="hero" className="article-hero cr-hero cr-poster cr-poster-art" data-lj-hero={post.slug} style={{ aspectRatio: '16 / 9' }}>
                                    {/* eslint-disable-next-line @next/next/no-img-element -- generated SVG (data URL) */}
                                    <img src={fallbackArt} alt="" />
                                </figure>
                            ) : null
                        })()}
                        <div className="cr-start">
                            <a className="cr-btn" href={startHref} data-cr-go="next">ページごとに読む →</a>
                            <a className="cr-btn cr-ghost" href="#all" data-cr-go="all">全文を表示</a>
                        </div>
                    </div>
                </header>

                <ChapterReader headings={readerHeadings} hasIntro={hasIntroGuess} />

                <div className="cr-main cr-wrap cr-g12">
                    {/* Left rail TOC (Article Editor): filled by the chapter reader */}
                    <div className="cr-rail">
                        <div data-cr-rail-slot />
                        <p className="cr-byline"><b>編集部</b><span>Noe Shiftica {sectionLabel}</span></p>
                    </div>
                    <div className="cr-prose">
                    <div data-slot="body" data-cr-body className="article-body cr-body native-link-cursor">
                        {(() => {
                            if (mdBody) return <MarkdownBody html={mdBody.html} />;
                            try {
                                if (post.content && typeof post.content === 'object' && 'root' in post.content) {
                                    return <RichText data={post.content as any} converters={bodyConverters} />;
                                } else if (post.content) {
                                    return <div dangerouslySetInnerHTML={{ __html: post.content as any }} />;
                                }
                            } catch (e) {
                                return <div className="p-4 bg-red-50 text-red-500 rounded">Content failed to load.</div>;
                            }
                            return null;
                        })()}
                    </div>

                    {/* Shown on the last page and in "all" mode */}
                    <div className="cr-after">
                        {(post as any).htmlEmbed?.bodyHtml && (
                            <HtmlEmbedBlock
                                bodyHtml={(post as any).htmlEmbed.bodyHtml}
                                embedCss={(post as any).htmlEmbed.embedCss ?? ''}
                                title={post.title}
                            />
                        )}

                        {(() => {
                            const cmd = (post.customMetaData as Record<string, any>) || {};
                            const tags = Array.isArray(cmd.tags) ? cmd.tags : [];
                            if (tags.length === 0) return null;
                            return (
                                <div className="article-tags cr-tags">
                                    {tags.map((tag, index) => (
                                        <Link key={index} href={`${basePath}/tag/${tag}`}>#{tag}</Link>
                                    ))}
                                </div>
                            );
                        })()}

                        <nav className="article-nav cr-more" aria-label="ほかの記事">
                            <p className="cr-more-h">Continue Reading</p>
                            <div className="cr-more-grid">
                                {prevPost ? (
                                    <Link href={`${basePath}/${prevPost.slug}`}>
                                        <small>← 前の記事</small>
                                        <span>{prevPost.title}</span>
                                    </Link>
                                ) : (
                                    <Link href={basePath}>
                                        <small>← 一覧へ</small>
                                        <span>{sectionLabel} の記事一覧</span>
                                    </Link>
                                )}
                                {nextPost ? (
                                    <Link href={`${basePath}/${nextPost.slug}`} className="cr-more-next" data-jw-next={waveOn ? "" : undefined}>
                                        <small>次の記事 →</small>
                                        <span>{nextPost.title}</span>
                                    </Link>
                                ) : (
                                    <Link href={basePath} className="cr-more-next">
                                        <small>一覧へ →</small>
                                        <span>{sectionLabel} の記事一覧</span>
                                    </Link>
                                )}
                            </div>
                            <div className="cr-more-all">
                                <Link href={basePath} className="cr-more-list">記事一覧</Link>
                            </div>
                        </nav>
                    </div>

                    <div data-cr-pager-slot />
                    </div>
                </div>
            </div>
        </main>
    )
}
