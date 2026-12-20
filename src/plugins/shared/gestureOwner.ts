// One owner per gesture (noe-shiftica #005). Plugins that read the same touch (the chapter
// reader's page swipe, the Journal wave's pull to the next article) ask here before acting, so a
// single swipe never does two things. Shared so neither plugin imports the other.

let owner: string | null = null

/** Take the current gesture. False when another plugin already holds it. */
export function claimGesture(who: string): boolean {
    if (owner && owner !== who) return false
    owner = who
    return true
}

/** Give the gesture back (only its holder can). */
export function releaseGesture(who: string): void {
    if (owner === who) owner = null
}

/** True when a plugin other than `who` holds the gesture. */
export function gestureTakenBy(who?: string): boolean {
    return owner !== null && owner !== who
}
