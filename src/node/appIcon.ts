import { promises as fs } from "fs"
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
 * The web app manifest entry for a custom `--app-icon`. `src` is one of the
 * bundled icon paths, since those serve the custom icon.
 */
export async function appIconManifestEntry(iconPath: string, src: string) {
  const type = getMediaMime(iconPath.toLowerCase())
  return {
    src,
    type,
    sizes: type === "image/svg+xml" ? "any" : await pngSize(iconPath),
    purpose: "any",
  }
}

/**
 * Read a PNG's dimensions from its header as a manifest `sizes` value. Browsers
 * only offer to install the app when the manifest declares a large enough icon.
 */
async function pngSize(pngPath: string): Promise<string> {
  const handle = await fs.open(pngPath)
  try {
    const { buffer, bytesRead } = await handle.read(Buffer.alloc(24), 0, 24, 0)
    // An 8-byte signature, then the IHDR chunk's length and type, then width
    // and height as 4-byte big-endian integers.
    if (bytesRead < 24 || buffer.toString("latin1", 1, 4) !== "PNG" || buffer.toString("latin1", 12, 16) !== "IHDR") {
      throw new Error(`--app-icon ${pngPath} is not a PNG file`)
    }
    return `${buffer.readUInt32BE(16)}x${buffer.readUInt32BE(20)}`
  } finally {
    await handle.close()
  }
}
