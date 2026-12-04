import { NextResponse } from 'next/server'
import { getPayload } from 'payload'
import configPromise from '@payload-config'
import { buildSearchIndex } from '@/plugins/siteNav/searchIndex'

// GET /api/search-index — published post titles / descriptions / tags for the site nav search.
// Public, read-only, no input. Cached at the CDN for 5 minutes.
export const dynamic = 'force-dynamic'

export async function GET() {
    try {
        const payload = await getPayload({ config: configPromise })
        const docs = await buildSearchIndex(payload)
        return NextResponse.json(
            { docs },
            { headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' } },
        )
    } catch (error) {
        console.error('[search-index] failed to build the index:', error)
        return NextResponse.json({ docs: [] }, { status: 500, headers: { 'Cache-Control': 'no-store' } })
    }
}
