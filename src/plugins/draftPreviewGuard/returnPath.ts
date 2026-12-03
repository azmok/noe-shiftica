/**
 * ログイン後に戻ってよいパスか。同じサイトの中のパス（`/` で始まり、`//` や `/\` で始まらない）だけ通す。
 * `?redirect=https://evil.example` や `//evil.example` のような外への飛ばし（オープンリダイレクト）は '/admin' にする。
 */
export function safeReturnPath(value: string | null | undefined, fallback = '/admin'): string {
  if (typeof value !== 'string' || value.length > 2000) return fallback
  if (!value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return fallback
  if (/[\u0000-\u001f\u007f]/.test(value)) return fallback
  return value
}
