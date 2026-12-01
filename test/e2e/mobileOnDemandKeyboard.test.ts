// Playwright e2e test for the on-demand on-screen keyboard feature that
// ships as a workbench inject in coder/code-server. The feature puts the
// Monaco editor in a read mode on touch devices by default, so taps don't
// summon the OS virtual keyboard; a double-tap in the editor enters
// typing mode, a tap outside the editor exits it.
//
// There's no cross-platform way to observe "the OS keyboard opened" in
// Playwright, so the assertions here target the three observable DOM
// side-effects the module produces:
//   1. `inputmode="none"` is stamped on Monaco's `.inputarea` while in
//      read mode, and removed while in typing mode. The OS honors this
//      attribute to suppress the virtual keyboard.
//   2. `.inputarea.focus()` does not actually land focus while in read
//      mode (the module's method override + focusin blur guard).
//   3. A double-tap inside the editor toggles both of the above.
//
// Touch is enabled per-test via `test.use({ hasTouch: true, ... })`
// because the project's Playwright config doesn't set it globally;
// without it the module stays dormant.

import { Page, CDPSession } from "playwright"
import { describe, test, expect } from "./baseFixture"

const EDITOR = ".monaco-editor"

async function cdp(page: Page): Promise<CDPSession> {
  return page.context().newCDPSession(page)
}

// Dispatch a single-finger tap at a point via CDP. Playwright's own
// touchscreen API would work for a single tap, but keeping everything
// on one path makes the double-tap sequencing below easier to read.
async function tap(session: CDPSession, x: number, y: number): Promise<void> {
  await session.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x, y, id: 1 }],
  })
  await session.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  })
}

async function doubleTap(session: CDPSession, x: number, y: number): Promise<void> {
  await tap(session, x, y)
  // Well under DOUBLE_TAP_MS (350ms) but long enough that the two taps
  // register as separate touch sequences.
  await new Promise((r) => setTimeout(r, 50))
  await tap(session, x, y)
}

async function waitForEditor(page: Page): Promise<void> {
  // The module's MutationObserver runs inside the page, so Monaco needs
  // to be fully mounted before the stamper can have stamped anything.
  await page.waitForSelector(`${EDITOR} textarea.inputarea`, { state: "attached", timeout: 30000 })
}

async function editorCenter(page: Page): Promise<{ x: number; y: number }> {
  const r = await page.evaluate((sel) => {
    const el = document.querySelector(sel) as HTMLElement | null
    if (!el) {
      return null
    }
    const b = el.getBoundingClientRect()
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 }
  }, EDITOR)
  if (!r) {
    throw new Error("editor element not found")
  }
  return r
}

async function getInputmode(page: Page): Promise<string | null> {
  return page.evaluate(() => {
    const ta = document.querySelector(".monaco-editor textarea.inputarea")
    return ta ? ta.getAttribute("inputmode") : null
  })
}

describe("mobile on-demand keyboard", [], {}, () => {
  test.use({
    hasTouch: true,
    isMobile: false,
    viewport: { width: 420, height: 820 },
  })

  test("stamps inputmode=none on the Monaco textarea on load", async ({ codeServerPage }) => {
    await waitForEditor(codeServerPage.page)
    const mode = await getInputmode(codeServerPage.page)
    expect(mode).toBe("none")
  })

  test(".focus() on the Monaco textarea is refused while in read mode", async ({ codeServerPage }) => {
    const page = codeServerPage.page
    await waitForEditor(page)
    const stuck = await page.evaluate(() => {
      const ta = document.querySelector(".monaco-editor textarea.inputarea") as HTMLTextAreaElement | null
      if (!ta) {
        return "no-textarea"
      }
      ta.focus()
      return document.activeElement === ta ? "focused" : "not-focused"
    })
    expect(stuck).toBe("not-focused")
  })

  test("double-tap in the editor enters typing mode (inputmode removed)", async ({ codeServerPage }) => {
    const page = codeServerPage.page
    await waitForEditor(page)
    expect(await getInputmode(page)).toBe("none")

    const center = await editorCenter(page)
    const session = await cdp(page)
    await doubleTap(session, center.x, center.y)
    // Give the toggle a tick to flush through stampAll().
    await page.waitForTimeout(100)
    expect(await getInputmode(page)).toBeNull()
  })

  test("tap outside the editor exits typing mode (inputmode re-stamped)", async ({ codeServerPage }) => {
    const page = codeServerPage.page
    await waitForEditor(page)

    const center = await editorCenter(page)
    const session = await cdp(page)
    await doubleTap(session, center.x, center.y)
    await page.waitForTimeout(100)
    expect(await getInputmode(page)).toBeNull()

    // Tap near the top-left of the viewport — safely outside the editor
    // canvas, inside the title/menu area.
    await tap(session, 5, 5)
    await page.waitForTimeout(100)
    expect(await getInputmode(page)).toBe("none")
  })
})
