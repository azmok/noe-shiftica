import { getImageProps } from "next/image"

// Hero renders up to the 7xl container (~1216px; 2x on Retina), so it must not use the
// 800px `medium` variant. Must be listed in next.config.ts `images.qualities`.
export const HERO_QUALITY = 90
export const HERO_SIZES = "(min-width: 1280px) 1200px, 100vw"

/** Asks for the very file the article's hero will use, while its card is open. */
export function preloadHero(src: string) {
    const { props } = getImageProps({ src, alt: "", fill: true, quality: HERO_QUALITY, sizes: HERO_SIZES })
    const im = new Image()
    im.decoding = "async"
    if (props.sizes) im.sizes = props.sizes
    if (props.srcSet) im.srcset = props.srcSet
    im.src = props.src
    return im
}
