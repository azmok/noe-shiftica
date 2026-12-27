import React from "react"
import { ListWithReader } from "@/plugins/cardTransition"

/** The list stays mounted while an article opened from it is read in the @reader slot (cardTransition README). */
export default function ListLayout({ children, reader }: { children: React.ReactNode; reader: React.ReactNode }) {
    return <ListWithReader reader={reader}>{children}</ListWithReader>
}
