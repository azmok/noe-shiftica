"use client"
import React, { useLayoutEffect, useRef } from "react"
import { articleMounted, LIST_ATTR, listBox } from "./reading"
import "./transition.css"

/** The list's layout: the list, and the article read over it (reading.ts says which of the two is on screen). */
export function ListWithReader({ children, reader }: { children: React.ReactNode; reader: React.ReactNode }) {
    return (
        <>
            <div ref={listBox} {...{ [LIST_ATTR]: "" }}>{children}</div>
            {reader}
        </>
    )
}

/** Around the article page in the @reader slot. */
export function ReaderSlot({ path, children }: { path: string; children: React.ReactNode }) {
    const ref = useRef<HTMLDivElement>(null)
    useLayoutEffect(() => (ref.current ? articleMounted(path, ref.current) : undefined), [path])
    return <div ref={ref} data-lj-article="">{children}</div>
}
