import { test, expect, type Page } from "@playwright/test"

// Needs at least three published General posts and one Developer post in the database.

test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
        localStorage.setItem("noe.navCoach", "done")
        localStorage.setItem("cr-coach-seen-v1", "1")
    })
})

const html = (page: Page) => page.locator("html")
const y = (page: Page) => page.evaluate(() => Math.round(scrollY))

async function openCard(page: Page, list: string) {
    await page.goto(list)
    await page.waitForSelector("[data-lj-ready]")
    await page.waitForTimeout(1000)
    await page.mouse.move(400, 400)
    await page.mouse.wheel(0, 200)
    await page.waitForTimeout(1500)
    const at = await y(page)
    await page.evaluate(() => {
        const hits = [...document.querySelectorAll<HTMLElement>(".lj-hit")]
        const mid = (e: Element) => { const r = e.getBoundingClientRect(); return Math.abs(r.top + r.height / 2 - innerHeight / 2) }
        const hit = hits.sort((a, b) => mid(a) - mid(b))[0]
        hit.focus({ preventScroll: true })
        hit.click()
    })
    await expect(page.locator(".lj-front-link")).toBeAttached()
    await page.waitForTimeout(1000)
    const entries = await page.evaluate(() => history.length)
    await page.evaluate(() => document.querySelector<HTMLElement>(".lj-front-link")!.click())
    await expect(html(page)).toHaveAttribute("data-lj-reading", "")
    await expect(page.locator("[data-lj-staged]")).toHaveCount(0)
    await page.waitForTimeout(1000)
    return { at, entries }
}

for (const list of ["/blog", "/dev"]) {
    test(`${list}: an article is read over the list and goes back to the same place`, async ({ page }) => {
        const { at, entries } = await openCard(page, list)
        expect(new URL(page.url()).pathname).toMatch(new RegExp(`^${list}/.+`))
        expect(await page.evaluate(() => history.length)).toBe(entries + 1)
        await expect(page.locator("#article-page")).toHaveCount(1)
        await expect(page.locator("iframe[src^='/']")).toHaveCount(0)
        await expect(page.locator("link[rel=canonical]")).toHaveAttribute("href", new RegExp(new URL(page.url()).pathname + "$"))
        const article = page.url()

        await page.evaluate(() => { setTimeout(() => history.back(), 0) })
        await expect(html(page)).not.toHaveAttribute("data-lj-reading", "")
        await expect(page.locator(".lj-hit:focus")).toHaveCount(1)
        expect(new URL(page.url()).pathname).toBe(list)
        expect(await y(page)).toBe(at)

        await page.evaluate(() => { setTimeout(() => history.forward(), 0) })
        await expect(html(page)).toHaveAttribute("data-lj-reading", "")
        expect(page.url()).toBe(article)

        // The same address by itself: the article page, no list.
        await page.reload()
        await expect(page.locator("#article-page")).toHaveCount(1)
        await expect(page.locator(".lj")).toHaveCount(0)
    })
}

test("the wave to the next article adds one entry; Back returns, then the list", async ({ page }) => {
    test.setTimeout(60000)
    const { at, entries } = await openCard(page, "/blog")
    const first = new URL(page.url()).pathname
    await page.evaluate(() => { location.hash = "#all" })
    await page.waitForTimeout(700)
    const go = page.locator("a[data-jw-next]")
    // The newest article has no next one: its link goes to the list.
    test.skip((await go.getAttribute("href")) === "/blog", "the card in the middle is the newest article")
    const before = await page.evaluate(() => history.length)
    expect(before).toBe(entries + 2) // the article, and its #all
    await go.evaluate((a: HTMLElement) => { a.scrollIntoView({ block: "center", behavior: "instant" }); a.click() })
    await expect(page.locator(".jw-overlay")).not.toHaveCount(0)
    await expect(page.locator(".jw-overlay")).toHaveCount(0, { timeout: 20000 })
    expect(new URL(page.url()).pathname).not.toBe(first)
    expect(await page.evaluate(() => history.length)).toBe(before + 1)
    await expect(html(page)).toHaveAttribute("data-lj-reading", "")

    for (const n of [1, 2]) {
        await page.evaluate(() => { setTimeout(() => history.back(), 0) })
        await page.waitForTimeout(1500)
        expect(new URL(page.url()).pathname, `back ${n}`).toBe(first)
    }
    await page.evaluate(() => { setTimeout(() => history.back(), 0) })
    await expect(html(page)).not.toHaveAttribute("data-lj-reading", "")
    await expect.poll(() => y(page)).toBe(at)
})

test("a tap is answered at once while the article is slow, and the card still turns into it", async ({ page }) => {
    await page.route((u) => u.searchParams.has("_rsc") && /^\/blog\/[^/]+$/.test(u.pathname), async (r) => {
        await new Promise((f) => setTimeout(f, 6000)) // longer than the router used to be given
        await r.continue().catch(() => {})
    })
    await page.addInitScript(() => {
        const w = window as unknown as { __names: string[]; __doc: number }
        w.__names = []
        w.__doc = Math.random()
        const start = document.startViewTransition.bind(document)
        document.startViewTransition = ((f: () => void) => {
            const vt = start(f)
            void vt.ready.then(() => w.__names.push(...document.getAnimations().map((a) => (a.effect as KeyframeEffect).pseudoElement ?? "")))
            return vt
        }) as typeof document.startViewTransition
    })
    await page.goto("/blog")
    await page.waitForSelector("[data-lj-ready]")
    const doc = await page.evaluate(() => (window as unknown as { __doc: number }).__doc)
    await page.locator(".lj-slot[data-focus] .lj-hit").evaluate((a: HTMLElement) => a.click())
    await page.locator(".lj-front-link").evaluate((a: HTMLElement) => a.click())
    await expect(page.locator(".lj-wait")).toBeVisible({ timeout: 300 })
    await expect(html(page)).toHaveAttribute("data-lj-reading", "", { timeout: 15000 })
    await expect(page.locator(".lj-wait")).toHaveCount(0)
    const after = await page.evaluate(() => {
        const w = window as unknown as { __doc: number; __names: string[] }
        return { doc: w.__doc, names: w.__names }
    })
    expect(after.doc, "the page itself was never loaded again").toBe(doc)
    expect(after.names).toContain("::view-transition-new(lj-pic)")
})
