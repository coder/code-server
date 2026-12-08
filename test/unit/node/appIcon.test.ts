import { promises as fs } from "fs"
import * as path from "path"
import { AppIcon } from "../../../src/node/appIcon"
import { clean, pngHeader, tmpdir } from "../../utils/helpers"

describe("AppIcon.read", () => {
  let dir: string

  const testName = "app-icon-read"
  beforeAll(async () => {
    await clean(testName)
    dir = await tmpdir(testName)
  })

  it("should read a PNG's dimensions", async () => {
    const icon = path.join(dir, "icon.png")
    await fs.writeFile(icon, pngHeader(512, 256))
    expect(AppIcon.read(icon)).toEqual(new AppIcon(icon, "image/png", "512x256"))
  })

  it("should declare an SVG for any size", async () => {
    const icon = path.join(dir, "icon.svg")
    await fs.writeFile(icon, "<svg/>")
    expect(AppIcon.read(icon)).toEqual(new AppIcon(icon, "image/svg+xml", "any"))
  })

  it("should reject a file that is not a PNG or SVG", async () => {
    const icon = path.join(dir, "icon.ico")
    await fs.writeFile(icon, "")
    expect(() => AppIcon.read(icon)).toThrow("--app-icon must be a .png or .svg file")
  })

  it("should reject a missing file", () => {
    expect(() => AppIcon.read(path.join(dir, "missing.svg"))).toThrow(/cannot be read: ENOENT/)
  })

  it("should reject a directory", async () => {
    const icon = path.join(dir, "directory.svg")
    await fs.mkdir(icon)
    expect(() => AppIcon.read(icon)).toThrow(`--app-icon ${icon} is not a file`)
  })

  it("should reject a PNG with an invalid header", async () => {
    const icon = path.join(dir, "not-a.png")
    await fs.writeFile(icon, "not a png")
    expect(() => AppIcon.read(icon)).toThrow(`--app-icon ${icon} is not a PNG file`)
  })

  it("should reject a PNG smaller than 144x144", async () => {
    const icon = path.join(dir, "small.png")
    await fs.writeFile(icon, pngHeader(144, 143))
    expect(() => AppIcon.read(icon)).toThrow(`--app-icon ${icon} is 144x143 pixels but must be at least 144x144 pixels`)
  })
})
