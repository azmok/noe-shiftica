import ArticlePage from "../../../[slug]/page"
import { ReaderSlot } from "@/plugins/cardTransition"

// The same article page as /blog/<slug>, shown over the list it was opened from (cardTransition README).
// A direct visit, a reload or a new tab gets the page itself, never this.
// Built ahead like the page itself: only then does the router fetch it whole before the tap.
export { generateMetadata, generateStaticParams } from "../../../[slug]/page"

export const revalidate = 60

export default async function ArticleOverList({ params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params
    return (
        <ReaderSlot path={`/blog/${decodeURIComponent(slug)}`}>
            <ArticlePage params={params} />
        </ReaderSlot>
    )
}
