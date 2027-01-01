import { mockLogger } from "../../../utils/helpers"
import * as httpserver from "../../../utils/httpserver"
import * as integration from "../../../utils/integration"

describe("vscode", () => {
  let codeServer: httpserver.HttpServer | undefined
  // TODO: Support setting this as an argument for tests.
  const previousEnvPassword = process.env.PASSWORD
  beforeEach(() => {
    process.env.PASSWORD = "test"
    mockLogger()
  })

  afterEach(async () => {
    if (typeof previousEnvPassword !== "undefined") {
      process.env.PASSWORD = previousEnvPassword
    } else {
      delete process.env.PASSWORD
    }
    if (codeServer) {
      await codeServer.dispose()
      codeServer = undefined
    }
    jest.clearAllMocks()
  })

  it("should fail origin check", async () => {
    await expect(async () => {
      codeServer = await integration.setup(["--auth=none"], "")
      await codeServer.wsWait("/vscode", {
        headers: {
          host: "localhost:8080",
          origin: "https://evil.org",
        },
      })
    }).rejects.toThrow()
  })

  it("should require auth", async () => {
    codeServer = await integration.setup(["--auth=password"], "")
    const resp = await codeServer.fetch("/mint-key", { method: "POST" })
    expect(resp.status).toBe(401)
  })

  it("should redirect /vscode to /vscode/", async () => {
    codeServer = await integration.setup(["--auth=none"], "")
    const resp = await codeServer.fetch("/vscode", { redirect: "manual" })
    expect(resp.status).toBe(302)
    // node-fetch resolves the relative Location header against the request URL.
    const location = new URL(resp.headers.get("location") || "")
    expect(location.pathname).toBe("/vscode/")
  })

  it("should preserve the query string when redirecting /vscode", async () => {
    codeServer = await integration.setup(["--auth=none"], "")
    const resp = await codeServer.fetch(
      "/vscode",
      { redirect: "manual" },
      { folder: "/tmp/project", workspace: "/tmp/test.code-workspace" },
    )
    expect(resp.status).toBe(302)
    const location = new URL(resp.headers.get("location") || "")
    expect(location.pathname).toBe("/vscode/")
    expect(location.search).toBe("?folder=%2Ftmp%2Fproject&workspace=%2Ftmp%2Ftest.code-workspace")
  })

  it("should not redirect /vscode/ or other paths under /vscode", async () => {
    codeServer = await integration.setup(["--auth=none"], "")
    const manifest = await codeServer.fetch("/vscode/manifest.json", { redirect: "manual" })
    expect(manifest.status).toBe(200)
    expect(manifest.headers.get("location")).toBeNull()

    const withSlash = await codeServer.fetch("/vscode/", { redirect: "manual" })
    expect(withSlash.status).not.toBe(302)
    expect(withSlash.headers.get("location")).toBeNull()
  })
})
