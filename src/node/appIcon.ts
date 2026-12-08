import * as fs from "fs"
import * as path from "path"
import { getMediaMime } from "./util"

/**
 * The bundled icons that code-server's pages and VS Code's workbench link to,
 * relative to the static root. A custom `--app-icon` is served in their place.
 */
export const bundledIconPaths = [
  "src/browser/media/favicon.ico",
  "src/browser/media/favicon-dark-support.svg",
  "src/browser/media/pwa-icon-192.png",
  "src/browser/media/pwa-icon-512.png",
]

/**
 * The smallest PNG that browsers accept as the icon of an installable app.
 */
export const minPngSize = 144

/**
 * A custom `--app-icon`, checked when the flags are parsed so that a bad file
 * stops code-server at startup instead of failing a later request.
 */
export class AppIcon {
  public constructor(
    /** Absolute path to the icon file. */
    public readonly path: string,
    /** The icon's MIME type. */
    public readonly type: string,
    /** The web app manifest `sizes` value. */
    public readonly sizes: string,
  ) {}

  /**
   * Check that `iconPath` is an existing PNG or SVG file and, for a PNG, read
   * its dimensions from its header.
   */
  public static read(iconPath: string): AppIcon {
    const extension = path.extname(iconPath).toLowerCase()
    if (extension !== ".png" && extension !== ".svg") {
      throw new Error("--app-icon must be a .png or .svg file")
    }
    let stat: fs.Stats
    try {
      stat = fs.statSync(iconPath)
    } catch (error: any) {
      throw new Error(`--app-icon ${iconPath} cannot be read: ${error.message}`)
    }
    if (!stat.isFile()) {
      throw new Error(`--app-icon ${iconPath} is not a file`)
    }
    return new AppIcon(iconPath, getMediaMime(`icon${extension}`), extension === ".svg" ? "any" : pngSize(iconPath))
  }
}

/**
 * Read a PNG's dimensions from its header as a manifest `sizes` value. Browsers
 * only offer to install the app when the manifest declares a large enough icon.
 */
function pngSize(pngPath: string): string {
  const buffer = Buffer.alloc(24)
  const fd = fs.openSync(pngPath, "r")
  let bytesRead: number
  try {
    bytesRead = fs.readSync(fd, buffer, 0, buffer.length, 0)
  } finally {
    fs.closeSync(fd)
  }
  // An 8-byte signature, then the IHDR chunk's length and type, then width
  // and height as 4-byte big-endian integers.
  if (bytesRead < 24 || buffer.toString("latin1", 1, 4) !== "PNG" || buffer.toString("latin1", 12, 16) !== "IHDR") {
    throw new Error(`--app-icon ${pngPath} is not a PNG file`)
  }
  const width = buffer.readUInt32BE(16)
  const height = buffer.readUInt32BE(20)
  if (width < minPngSize || height < minPngSize) {
    throw new Error(
      `--app-icon ${pngPath} is ${width}x${height} pixels but must be at least ${minPngSize}x${minPngSize} pixels`,
    )
  }
  return `${width}x${height}`
}
