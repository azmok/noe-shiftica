import ArticlePage from "../../../[slug]/page"
import { ReaderSlot } from "@/plugins/cardTransition"

// The same article page as /blog/<slug>, shown over the list it was opened from (cardTransition README).
// A direct visit, a reload or a new tab gets the page itself, never this.
export { generateMetadata } from "../../../[slug]/page"

export const revalidate = 60

// Built on its first visit, then served from the cache like the page itself.
export async function generateStaticParams() {
    return []
}

export default async function ArticleOverList({ params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params
    return (
        <ReaderSlot path={`/blog/${decodeURIComponent(slug)}`}>
            <ArticlePage params={params} />
        </ReaderSlot>
    )
}
