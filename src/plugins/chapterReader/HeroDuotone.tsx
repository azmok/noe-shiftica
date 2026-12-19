import React from "react"
import { NOE_DUO, tableValues, type Duo } from "./duotone"

const filter = (id: string, d: Duo) => (
    <filter id={id} colorInterpolationFilters="sRGB">
        <feColorMatrix type="saturate" values="0" />
        <feComponentTransfer>
            <feFuncR type="table" tableValues={tableValues(d, 0)} />
            <feFuncG type="table" tableValues={tableValues(d, 1)} />
            <feFuncB type="table" tableValues={tableValues(d, 2)} />
        </feComponentTransfer>
    </filter>
)

/** SVG filters for the hero photo; CSS picks the light or dark one (reader editorial.css). */
export function HeroDuotoneFilters() {
    return (
        <svg width="0" height="0" aria-hidden="true" focusable="false" style={{ position: "absolute" }}>
            <defs>
                {filter("noe-duo-light", NOE_DUO.light)}
                {filter("noe-duo-dark", NOE_DUO.dark)}
            </defs>
        </svg>
    )
}
