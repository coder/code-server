import { test as base } from "@playwright/test"
import { promises as fs } from "fs"
import * as path from "path"
import { getMaybeProxiedCodeServer } from "../utils/helpers"
import { describe, test, expect } from "./baseFixture"

function runTestExtensionTests() {
  // This will only work if the test extension is loaded into code-server.
  test("should have access to VSCODE_PROXY_URI", async ({ codeServerPage }) => {
    const address = await getMaybeProxiedCodeServer(codeServerPage)

    await codeServerPage.waitForTestExtensionLoaded()
    await codeServerPage.executeCommandViaMenus("code-server: Get proxy URI")

    // Remove end slash in address.
    const normalizedAddress = address.replace(/\/+$/, "")
    await expect(codeServerPage.page.getByText(`Info: proxyUri: ${normalizedAddress}/proxy/{{port}}/`)).toBeVisible()
  })

  runExternalUriTests()
}

function runExternalUriTests(proxyEndpointTemplate?: string) {
  const cases = [
    {
      name: "path",
      input: "http://127.0.0.1:1234/my/path",
      suffix: "/my/path",
    },
    {
      name: "query and fragment",
      input: "http://localhost:1234/my/path?token=abc&mode=preview#section",
      suffix: "/my/path?token%3Dabc%26mode%3Dpreview#section",
    },
    {
      name: "encoded components",
      input: "http://0.0.0.0:1234/my%20path/%23file?token=a%20b#my%20section",
      suffix: "/my%20path/%23file?token%3Da%20b#my%20section",
    },
    {
      name: "root path",
      input: "http://127.0.0.1:1234/",
      suffix: "/",
    },
  ]

  for (const { name, input, suffix } of cases) {
    test(`asExternalUri should preserve ${name}`, async ({ codeServerPage }) => {
      const address = await getMaybeProxiedCodeServer(codeServerPage)
      const normalizedAddress = address.replace(/\/+$/, "")
      const proxyBase = proxyEndpointTemplate
        ? new URL(proxyEndpointTemplate.replace("{{port}}", "1234"), `${normalizedAddress}/`).toString()
        : `${normalizedAddress}/proxy/1234/`

      await codeServerPage.waitForTestExtensionLoaded()
      await codeServerPage.executeCommandViaMenus("code-server: asExternalUri test")

      await codeServerPage.page.waitForSelector(".quick-input-widget:focus-within")
      await codeServerPage.page.keyboard.type(input)
      await codeServerPage.page.keyboard.press("Enter")

      // The test extension displays URI.toString(), which also encodes query delimiters.
      const output = `${proxyBase.replace(/\/$/, "")}${suffix}`
      await expect(
        codeServerPage.page.getByText(`Info: input: ${input} output: ${output}`, { exact: true }),
      ).toBeVisible()
    })
  }
}

const flags = ["--disable-workspace-trust", "--extensions-dir", path.join(__dirname, "./extensions")]

describe("Extensions", flags, {}, () => {
  runTestExtensionTests()
})

describe("Profile extensions", flags, {}, () => {
  test("should keep web and remote extension lists separate in a named profile", async ({ codeServerPage }) => {
    await codeServerPage.waitForTestExtensionLoaded()
    const remote = await fs.readFile(path.join(__dirname, "extensions/extensions.json"), "utf8")
    const profile = path.join(await codeServerPage.workspaceDir, "User/profiles/test")
    const remoteFile = path.join(profile, "extensions.json")
    const webFile = path.join(profile, "web-extensions.json")
    await fs.mkdir(profile, { recursive: true })
    await fs.writeFile(remoteFile, remote)
    const manifest = { name: "web", publisher: "test", version: "1.0.0", engines: { vscode: "*" } }
    const web = {
      identifier: { id: "test.web" },
      version: manifest.version,
      location: { scheme: "https", authority: "example.org", path: "/web" },
      manifest,
    }
    await fs.writeFile(webFile, JSON.stringify([web]))

    await codeServerPage.page.evaluate((path) => {
      const location = { $mid: 1, scheme: "vscode-remote", path }
      localStorage.setItem("userDataProfiles", JSON.stringify([{ name: "Test", location }]))
    }, profile)
    const payload = encodeURIComponent(JSON.stringify([["profile", "Test"]]))
    await codeServerPage.navigate(`/?payload=${payload}`)
    await codeServerPage.waitForTestExtensionLoaded()
    expect(JSON.parse(await fs.readFile(remoteFile, "utf8"))).toEqual(JSON.parse(remote))
    expect(JSON.parse(await fs.readFile(webFile, "utf8"))[0].defaultManifestTranslations).toBeNull()
  })

  for (const includeWebExtension of [true, false]) {
    test(`should migrate a legacy profile ${includeWebExtension ? "with" : "without"} browser extensions`, async ({
      codeServerPage,
    }) => {
      await codeServerPage.waitForTestExtensionLoaded()
      const remote = JSON.parse(await fs.readFile(path.join(__dirname, "extensions/extensions.json"), "utf8"))
      const profile = path.join(await codeServerPage.workspaceDir, `User/profiles/legacy-${includeWebExtension}`)
      const remoteFile = path.join(profile, "extensions.json")
      const webFile = path.join(profile, "web-extensions.json")
      const web = {
        identifier: { id: "test.legacy-web" },
        version: "1.0.0",
        location: { scheme: "https", authority: "example.org", path: "/legacy-web" },
        manifest: {
          name: "legacy-web",
          displayName: "Legacy Browser Extension",
          publisher: "test",
          version: "1.0.0",
          engines: { vscode: "*" },
        },
        defaultManifestTranslations: null,
      }
      const legacy = JSON.stringify(includeWebExtension ? [...remote, web] : remote, null, 2)
      await fs.mkdir(profile, { recursive: true })
      await fs.writeFile(remoteFile, legacy)
      await expect(fs.stat(webFile)).rejects.toThrow()

      await codeServerPage.page.evaluate((path) => {
        const location = { $mid: 1, scheme: "vscode-remote", path }
        localStorage.setItem("userDataProfiles", JSON.stringify([{ name: "Legacy", location }]))
      }, profile)
      const payload = encodeURIComponent(JSON.stringify([["profile", "Legacy"]]))
      await codeServerPage.navigate(`/?payload=${payload}`)
      await codeServerPage.waitForTestExtensionLoaded()

      const expectedWeb = includeWebExtension ? [web] : []
      await expect.poll(async () => JSON.parse(await fs.readFile(webFile, "utf8"))).toEqual(expectedWeb)
      expect(await fs.readFile(remoteFile, "utf8")).toBe(legacy)
      if (includeWebExtension) {
        await codeServerPage.executeCommandViaMenus("Extensions: Show Installed Extensions")
        await expect(
          codeServerPage.page.locator(".extensions-viewlet .extension-list-item").filter({
            hasText: "Legacy Browser Extension",
          }),
        ).toBeVisible()
      }

      await fs.writeFile(remoteFile, JSON.stringify(remote))
      await codeServerPage.navigate(`/?payload=${payload}`)
      await codeServerPage.waitForTestExtensionLoaded()
      expect(JSON.parse(await fs.readFile(webFile, "utf8"))).toEqual(expectedWeb)
      expect(await fs.readFile(remoteFile, "utf8")).toBe(JSON.stringify(remote))
    })
  }
})

for (const proxyEndpointTemplate of ["./proxy/{{port}}", "https://{{port}}-workspace.example.com"]) {
  describe(
    `Extensions with VSCODE_PROXY_URI=${proxyEndpointTemplate}`,
    flags,
    { VSCODE_PROXY_URI: proxyEndpointTemplate },
    () => {
      runExternalUriTests(proxyEndpointTemplate)
    },
  )
}

if (process.env.USE_PROXY !== "1") {
  describe("Extensions with --cert", [...flags, "--cert"], {}, () => {
    runTestExtensionTests()
  })
} else {
  base.describe("Extensions with --cert", () => {
    base.skip("skipped because USE_PROXY is set", () => {
      // Playwright will not show this without a function.
    })
  })
}
