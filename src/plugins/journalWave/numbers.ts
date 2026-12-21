import { getPayload } from "payload"
import config from "@payload-config"

// Mirror General's exact ordering, including the list's limit. Never infer
// adjacency from arithmetic (publication dates can be tied).
export async function journalNumbers(from: string, to: string) {
    try {
        const payload = await getPayload({ config })
        const { docs } = await payload.find({
            collection: "posts",
            where: { _status: { equals: "published" } },
            sort: "-publishedAt",
            limit: 1000,
            depth: 0,
            select: { slug: true },
        })
        const rank = (slug: string) => docs.findIndex((post) => post.slug === slug)
        const a = rank(from),
            b = rank(to)
        if (a >= 0 && b >= 0)
            return { from: String(docs.length - a).padStart(3, "0"), to: String(docs.length - b).padStart(3, "0") }
    } catch {
        /* Optional visual label. The existing article link remains authoritative. */
    }
}
