/**
 * Serialises structured data for a `<script type="application/ld+json">` tag.
 *
 * Plain JSON.stringify leaves `<`, `>` and `&` as-is, so a post title containing
 * `</script><script>…` would close the tag and run as JavaScript (stored XSS).
 * Escaping them as < / > / & keeps the JSON identical for parsers.
 * U+2028 / U+2029 are escaped too (legal in JSON, but line terminators in older JS).
 */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029')
}
