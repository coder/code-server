import { promises as fs } from "fs"
import * as path from "path"
import { bundledIconPaths } from "../../../../src/node/appIcon"
import { rootPath } from "../../../../src/node/constants"
import { clean, mockLogger, tmpdir } from "../../../utils/helpers"
import * as httpserver from "../../../utils/httpserver"
import * as integration from "../../../utils/integration"

/** The PNG signature and an IHDR chunk declaring the given dimensions. */
function pngHeader(width: number, height: number): Buffer {
  const ihdr = Buffer.alloc(25)
  ihdr.writeUInt32BE(13, 0)
  ihdr.write("IHDR", 4, "latin1")
  ihdr.writeUInt32BE(width, 8)
  ihdr.writeUInt32BE(height, 12)
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), ihdr])
}

describe("--app-icon", () => {
  let codeServer: httpserver.HttpServer | undefined
  let iconDir: string

  const testName = "app-icon"
  beforeAll(async () => {
    mockLogger()
    await clean(testName)
    // A dot directory, like ~/.config, where an operator is likely to keep it.
    iconDir = path.join(await tmpdir(testName), ".config")
    await fs.mkdir(iconDir)
  })

  afterEach(async () => {
    if (codeServer) {
      await codeServer.dispose()
      codeServer = undefined
    }
  })

  it("should serve a PNG icon in place of every bundled icon", async () => {
    const icon = path.join(iconDir, "icon.png")
    const content = pngHeader(300, 200)
    await fs.writeFile(icon, content)
    codeServer = await integration.setup(["--auth=none", `--app-icon=${icon}`], "")

    for (const iconPath of bundledIconPaths) {
      const resp = await codeServer.fetch(`/_static/${iconPath}`)
      expect(resp.status).toBe(200)
      expect(resp.headers.get("content-type")).toBe("image/png")
      expect(Buffer.from(await resp.arrayBuffer())).toEqual(content)
    }

    const resp = await codeServer.fetch("/manifest.json")
    expect(resp.status).toBe(200)
    expect((await resp.json()).icons).toEqual([
      { src: "./_static/src/browser/media/pwa-icon-512.png", type: "image/png", sizes: "300x200", purpose: "any" },
    ])
  })

  it("should declare an SVG icon for any size", async () => {
    const icon = path.join(iconDir, "icon.svg")
    const content = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"/>'
    await fs.writeFile(icon, content)
    codeServer = await integration.setup(["--auth=none", `--app-icon=${icon}`], "")

    const resp = await codeServer.fetch("/_static/src/browser/media/favicon.ico")
    expect(resp.status).toBe(200)
    expect(resp.headers.get("content-type")).toMatch(/^image\/svg\+xml/)
    expect(await resp.text()).toBe(content)

    const manifest = await (await codeServer.fetch("/manifest.json")).json()
    expect(manifest.icons).toEqual([
      { src: "./_static/src/browser/media/pwa-icon-512.png", type: "image/svg+xml", sizes: "any", purpose: "any" },
    ])
  })

  it("should fail the manifest request when the PNG is not a PNG", async () => {
    const icon = path.join(iconDir, "not-a.png")
    await fs.writeFile(icon, "not a png")
    codeServer = await integration.setup(["--auth=none", `--app-icon=${icon}`], "")

    const resp = await codeServer.fetch("/manifest.json")
    expect(resp.status).toBe(500)
  })

  it("should serve the bundled icons without the flag", async () => {
    codeServer = await integration.setup(["--auth=none"], "")

    const resp = await codeServer.fetch("/_static/src/browser/media/pwa-icon-512.png")
    expect(resp.status).toBe(200)
    expect(Buffer.from(await resp.arrayBuffer())).toEqual(
      await fs.readFile(path.join(rootPath, "src/browser/media/pwa-icon-512.png")),
    )

    const manifest = await (await codeServer.fetch("/manifest.json")).json()
    expect(manifest.icons).toHaveLength(4)
  })
})
