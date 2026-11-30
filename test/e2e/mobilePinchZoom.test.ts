// Submission-ready Playwright e2e test for the mobile pinch-to-zoom
// feature that ships as a workbench inject in coder/code-server. Place
// this file at `test/e2e/mobilePinchZoom.test.ts` in the coder/code-server
// tree (next to `appName.test.ts`, `terminal.test.ts`, etc.) so it is
// picked up by `test/playwright.config.ts`. Run with:
//   npm run test:e2e -- --grep "mobile pinch"
// The test enables touch via `test.use({ hasTouch: true, ... })` because
// the project's Playwright config does not set it globally, and injects
// a two-finger pinch through Chrome DevTools Protocol
// (`Input.dispatchTouchEvent`) since Playwright's public touchscreen API
// is single-touch only. The workbench feature itself is expected to be
// active in the served HTML; this test asserts its observable effects
// on `.monaco-editor` and `.explorer-folders-view` inline styles rather
// than poking any internals.

import { Page, CDPSession } from "playwright"
import { describe, test, expect } from "./baseFixture"

const EDITOR = ".monaco-editor"
const EXPLORER = ".explorer-folders-view, .explorer-viewlet"

type Point = { x: number; y: number }
type Rect = { x: number; y: number; w: number; h: number }

async function cdp(page: Page): Promise<CDPSession> {
  return page.context().newCDPSession(page)
}

// Dispatch a two-finger pinch directly through CDP. Monaco's handlers
// require `e.touches.length === 2`; Playwright's touchscreen API is
// single-touch, so we drop to the protocol level.
async function pinch(
  session: CDPSession,
  from: [Point, Point],
  to: [Point, Point],
  steps = 12,
): Promise<void> {
  const mk = (p1: Point, p2: Point) => [
    { x: p1.x, y: p1.y, id: 1 },
    { x: p2.x, y: p2.y, id: 2 },
  ]
  await session.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: mk(from[0], from[1]),
  })
  for (let i = 1; i <= steps; i++) {
    const t = i / steps
    const p1 = { x: from[0].x + (to[0].x - from[0].x) * t, y: from[0].y + (to[0].y - from[0].y) * t }
    const p2 = { x: from[1].x + (to[1].x - from[1].x) * t, y: from[1].y + (to[1].y - from[1].y) * t }
    await session.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: mk(p1, p2) })
    await new Promise((r) => setTimeout(r, 30))
  }
  await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] })
}

async function drag(session: CDPSession, from: Point, to: Point, steps = 10): Promise<void> {
  await session.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x: from.x, y: from.y, id: 1 }],
  })
  for (let i = 1; i <= steps; i++) {
    const t = i / steps
    const p = { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t }
    await session.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: p.x, y: p.y, id: 1 }],
    })
    await new Promise((r) => setTimeout(r, 30))
  }
  await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] })
}

// Pick the largest visible .monaco-editor. Monaco builds many of them
// (minimap, suggest widget, chat overflow containers). We only want the
// big editing surface.
async function findLargestVisibleEditorRect(page: Page): Promise<Rect> {
  const r = await page.evaluate((sel) => {
    const nodes = Array.from(document.querySelectorAll(sel)) as HTMLElement[]
    let best: { x: number; y: number; w: number; h: number } | null = null
    let bestArea = 0
    for (const el of nodes) {
      const rect = el.getBoundingClientRect()
      if (rect.width < 200 || rect.height < 200) continue
      if (rect.width * rect.height > bestArea) {
        bestArea = rect.width * rect.height
        best = { x: rect.x, y: rect.y, w: rect.width, h: rect.height }
      }
    }
    return best
  }, EDITOR)
  if (!r) throw new Error(`no visible match for ${EDITOR}`)
  return r
}

async function findExplorerRect(page: Page): Promise<Rect> {
  const r = await page.evaluate((sel) => {
    const nodes = Array.from(document.querySelectorAll(sel)) as HTMLElement[]
    let best: { x: number; y: number; w: number; h: number } | null = null
    let bestArea = 0
    for (const el of nodes) {
      const rect = el.getBoundingClientRect()
      if (rect.width * rect.height > bestArea) {
        bestArea = rect.width * rect.height
        best = { x: rect.x, y: rect.y, w: rect.width, h: rect.height }
      }
    }
    return best
  }, EXPLORER)
  if (!r) throw new Error(`no match for ${EXPLORER}`)
  return r
}

function center(r: Rect): Point {
  return { x: r.x + r.w / 2, y: r.y + r.h / 2 }
}

// Tag the big editor so subsequent reads track the same node even if
// its rect grows past siblings after zoom.
async function tagEditor(page: Page): Promise<void> {
  await page.evaluate((sel) => {
    const nodes = Array.from(document.querySelectorAll(sel)) as HTMLElement[]
    let best: HTMLElement | null = null
    let bestArea = 0
    for (const el of nodes) {
      const r = el.getBoundingClientRect()
      if (r.width < 200 || r.height < 200) continue
      if (r.width * r.height > bestArea) {
        bestArea = r.width * r.height
        best = el
      }
    }
    if (best) (best as HTMLElement).dataset.pzmarker = "1"
  }, EDITOR)
}

async function readEditorZoom(page: Page): Promise<string> {
  return page.evaluate(() => {
    const marked = document.querySelector(".monaco-editor[data-pzmarker]") as HTMLElement | null
    return marked ? marked.style.zoom || "" : "<missing>"
  })
}

async function readEditorTransform(page: Page): Promise<string> {
  return page.evaluate(() => {
    const marked = document.querySelector(".monaco-editor[data-pzmarker]") as HTMLElement | null
    return marked ? marked.style.transform || "" : "<missing>"
  })
}

async function readExplorerZoom(page: Page): Promise<string> {
  return page.evaluate((sel) => {
    const nodes = Array.from(document.querySelectorAll(sel)) as HTMLElement[]
    for (const el of nodes) if (el.style.zoom) return el.style.zoom
    return ""
  }, EXPLORER)
}

// After zoom-in the editor rect may extend past the viewport; drag
// coordinates must lie inside BOTH the editor rect AND the visible
// viewport, else `elementFromPoint` returns <body> and the pan handler
// (which keys off `closest('.monaco-editor')`) sees no target.
async function visibleEditorCenter(page: Page): Promise<Point> {
  return page.evaluate(() => {
    const marked = document.querySelector(".monaco-editor[data-pzmarker]") as HTMLElement
    const r = marked.getBoundingClientRect()
    const vx1 = Math.max(0, r.x)
    const vy1 = Math.max(0, r.y)
    const vx2 = Math.min(window.innerWidth, r.x + r.width)
    const vy2 = Math.min(window.innerHeight, r.y + r.height)
    return { x: (vx1 + vx2) / 2, y: (vy1 + vy2) / 2 }
  })
}

// Open an untitled editor so there is a live Monaco surface to pinch.
// The Welcome tab has no matching `.monaco-editor`.
async function openUntitled(page: Page): Promise<void> {
  await page.keyboard.press("Escape").catch(() => {})
  await page.keyboard.press("Control+KeyN")
  await expect
    .poll(
      async () =>
        page.evaluate(() =>
          Array.from(document.querySelectorAll(".monaco-editor")).some((el) => {
            const r = (el as HTMLElement).getBoundingClientRect()
            return r.width > 400 && r.height > 400
          }),
        ),
      { timeout: 30_000, intervals: [250, 500, 1000] },
    )
    .toBe(true)
  await page.waitForTimeout(600)
  await page.keyboard.type("hello mobile pinch zoom\n".repeat(30), { delay: 2 })
  await page.waitForTimeout(400)
}

// NOTE: a true mobile viewport (~412px) collapses code-server's layout
// so the editor column is ~18px wide and gesture coordinates become
// ambiguous between editor and side bar. Use a desktop viewport with
// touch enabled; the feature responds to TouchEvent regardless of
// media queries.
describe(
  "mobile pinch-zoom + drag-to-pan",
  ["--disable-workspace-trust"],
  {},
  () => {
    test.use({ hasTouch: true, viewport: { width: 1280, height: 900 } })

    test.beforeEach(async ({ codeServerPage }) => {
      const page = codeServerPage.page
      await page.waitForSelector(EXPLORER, { timeout: 30_000 })
      await page.waitForTimeout(1000)
      await openUntitled(page)
      await tagEditor(page)
    })

    test("pinch-out on the editor raises style.zoom toward 2", async ({ codeServerPage }) => {
      const page = codeServerPage.page
      const session = await cdp(page)
      const c = center(await findLargestVisibleEditorRect(page))
      await pinch(
        session,
        [{ x: c.x - 30, y: c.y }, { x: c.x + 30, y: c.y }],
        [{ x: c.x - 120, y: c.y }, { x: c.x + 120, y: c.y }],
      )
      await page.waitForTimeout(400)
      const z = parseFloat(await readEditorZoom(page))
      expect(z).toBeGreaterThan(1.8)
      expect(z).toBeLessThanOrEqual(3)
    })

    test("pinch back to 1x strips inline zoom + transform", async ({ codeServerPage }) => {
      const page = codeServerPage.page
      const session = await cdp(page)
      const c = center(await findLargestVisibleEditorRect(page))
      await pinch(
        session,
        [{ x: c.x - 30, y: c.y }, { x: c.x + 30, y: c.y }],
        [{ x: c.x - 120, y: c.y }, { x: c.x + 120, y: c.y }],
      )
      await page.waitForTimeout(250)
      expect(parseFloat(await readEditorZoom(page))).toBeGreaterThan(1.5)

      await pinch(
        session,
        [{ x: c.x - 120, y: c.y }, { x: c.x + 120, y: c.y }],
        [{ x: c.x - 15, y: c.y }, { x: c.x + 15, y: c.y }],
      )
      await page.waitForTimeout(500)

      expect(await readEditorZoom(page)).toBe("")
      expect(await readEditorTransform(page)).toBe("")
    })

    test("single-finger drag on a zoomed editor sets non-zero translate", async ({ codeServerPage }) => {
      const page = codeServerPage.page
      const session = await cdp(page)
      const c = center(await findLargestVisibleEditorRect(page))

      await pinch(
        session,
        [{ x: c.x - 30, y: c.y }, { x: c.x + 30, y: c.y }],
        [{ x: c.x - 90, y: c.y }, { x: c.x + 90, y: c.y }],
      )
      await page.waitForTimeout(300)
      expect(parseFloat(await readEditorZoom(page))).toBeGreaterThan(1.3)

      const c2 = await visibleEditorCenter(page)
      await drag(session, { x: c2.x + 30, y: c2.y + 30 }, { x: c2.x - 80, y: c2.y - 60 })
      await page.waitForTimeout(300)

      const tr = await readEditorTransform(page)
      expect(tr).toMatch(/translate\(\s*-?\d+(?:\.\d+)?px,\s*-?\d+(?:\.\d+)?px\s*\)/)
      const m = /translate\(\s*(-?\d+(?:\.\d+)?)px,\s*(-?\d+(?:\.\d+)?)px\s*\)/.exec(tr)
      expect(m).not.toBeNull()
      const tx = parseFloat(m![1])
      const ty = parseFloat(m![2])
      expect(Math.abs(tx) + Math.abs(ty)).toBeGreaterThan(0)
    })

    test("pinch on the explorer zooms it independently of the editor", async ({ codeServerPage }) => {
      const page = codeServerPage.page
      const session = await cdp(page)

      const ec = center(await findLargestVisibleEditorRect(page))
      await pinch(
        session,
        [{ x: ec.x - 30, y: ec.y }, { x: ec.x + 30, y: ec.y }],
        [{ x: ec.x - 80, y: ec.y }, { x: ec.x + 80, y: ec.y }],
      )
      await page.waitForTimeout(300)
      const editorZoomBefore = await readEditorZoom(page)
      expect(parseFloat(editorZoomBefore)).toBeGreaterThan(1.1)

      const xc = center(await findExplorerRect(page))
      await pinch(
        session,
        [{ x: xc.x - 20, y: xc.y }, { x: xc.x + 20, y: xc.y }],
        [{ x: xc.x - 80, y: xc.y }, { x: xc.x + 80, y: xc.y }],
      )
      await page.waitForTimeout(400)

      const explorerZoom = parseFloat(await readExplorerZoom(page))
      const editorZoomAfter = await readEditorZoom(page)
      expect(explorerZoom).toBeGreaterThan(1.5)
      expect(editorZoomAfter).toBe(editorZoomBefore)
    })
  },
)
