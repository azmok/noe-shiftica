import { test, expect } from "@playwright/test"

for (const [name, width, height, touch] of [
    ["desktop", 1366, 850, false],
    ["phone", 390, 844, true],
    ["phone landscape", 844, 390, true],
    ["tablet", 820, 1180, true],
    ["tablet landscape", 1180, 820, true],
] as const) {
    test.describe(name, () => {
        test.use({ viewport: { width, height }, hasTouch: touch, isMobile: touch })
        test("guide teaches the gesture, remembers success and reopens", async ({ page }) => {
            test.setTimeout(60000)
            await page.goto("/about")
            const card = page.locator(".sn-coach-card")
            const nav = page.locator(".sn-root")
            await expect(card).toBeVisible()
            await expect(card.getByRole("heading")).toHaveText(touch ? "余白をダブルタップ" : "余白をダブルクリック")
            await expect(card.locator(".sn-wave")).toHaveCount(2)
            await page.evaluate(() => document.fonts.ready.then(() => undefined))
            expect(await page.evaluate(() => Array.from(document.fonts)
                .filter(font => font.family.startsWith("Coach") && font.status === "loaded")
                .map(font => font.weight).sort())).toEqual(["100 700", "300", "500"])
            for (const theme of ["light", "dark"]) {
                await page.evaluate(t => document.documentElement.dataset.theme = t, theme)
                await expect(card).toBeInViewport({ ratio: 1 })
                await expect(card.locator(".sn-wave").last()).toHaveCSS("animation-delay", "0.225s")
                await test.info().attach(theme, { body: await page.screenshot(), contentType: "image/png" })
            }
            const art = card.locator(".sn-coach-art")
            const box = (await art.boundingBox())!
            const x = box.x + box.width / 2
            const y = box.y + box.height / 2
            if (touch) {
                await page.touchscreen.tap(x, y)
                await page.touchscreen.tap(x, y)
            } else await page.mouse.dblclick(x, y)
            await expect(nav).not.toHaveAttribute("data-hidden", "true")
            await expect(card).toHaveText(/OK/)
            await expect(card).toHaveCount(0)
            await page.keyboard.press("Escape")
            await expect(nav).toHaveAttribute("data-hidden", "true")
            await page.reload()
            await expect.poll(() => page.evaluate(() => localStorage.getItem("noe.navCoach"))).toBe("done")
            await expect(page.getByRole("button", { name: "How to use this website" })).toBeAttached()
            await expect(card).toHaveCount(0)
            await page.getByRole("button", { name: "How to use this website" }).click()
            await expect(card).toBeVisible()
            await page.keyboard.press("Enter")
            await expect(card).toHaveText(/OK/)
        })
    })
}
