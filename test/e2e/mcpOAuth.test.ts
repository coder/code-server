import * as express from "express"
import { promises as fs } from "fs"
import * as path from "path"
import { HttpServer } from "../utils/httpserver"
import { expect, test as base } from "./baseFixture"
import { CodeServer } from "./models/CodeServer"

async function startOAuthServer() {
  const server = new HttpServer()
  const app = express.default()
  app.use(express.json(), express.urlencoded({ extended: false }))
  await server.listen(app)

  const origin = `http://127.0.0.1:${server.port()}`
  const resource = `${origin}/mcp`
  const redirectUri = `${origin}/redirect?tenant=one%20two`
  const clientId = "test-client"
  const code = "test-code"
  const accessToken = "test-token"
  const requests = {
    registration: undefined as unknown,
    authorization: undefined as URLSearchParams | undefined,
    token: undefined as unknown,
    authenticated: false,
  }
  const oauth = { resource, redirectUri, requests, callbackOrigin: "", dispose: server.dispose }

  app.get("/.well-known/oauth-protected-resource", (_req, res) => {
    res.json({ resource, authorization_servers: [origin], scopes_supported: ["read"] })
  })
  app.get("/.well-known/oauth-authorization-server", (_req, res) => {
    res.json({
      issuer: origin,
      registration_endpoint: `${origin}/register`,
      authorization_endpoint: `${origin}/authorize`,
      token_endpoint: `${origin}/token`,
      response_types_supported: ["code"],
      code_challenge_methods_supported: ["S256"],
    })
  })
  app.post("/register", (req, res) => {
    requests.registration = req.body
    res.status(201).json({ client_id: clientId })
  })
  app.get("/authorize", (req, res) => {
    const params = new URL(req.originalUrl, origin).searchParams
    requests.authorization = params
    const state = params.get("state")
    if (params.get("redirect_uri") !== redirectUri || !state) {
      res.sendStatus(400)
      return
    }
    const redirect = new URL(redirectUri)
    redirect.searchParams.set("code", code)
    redirect.searchParams.set("state", state)
    res.redirect(redirect.toString())
  })
  app.get("/redirect", (req, res) => {
    const { state } = req.query
    // VS Code URL-encodes the callback query before passing the URL as OAuth state.
    const callback = typeof state === "string" ? URL.parse(decodeURIComponent(state)) : null
    if (!callback || callback.origin !== oauth.callbackOrigin || !callback.pathname.endsWith("/callback")) {
      res.sendStatus(400)
      return
    }
    callback.searchParams.set("code", String(req.query.code))
    res.redirect(callback.toString())
  })
  app.post("/token", (req, res) => {
    requests.token = req.body
    res.json({ access_token: accessToken, token_type: "Bearer", scope: "read" })
  })
  app.get("/mcp", (_req, res) => {
    res.sendStatus(405)
  })
  app.post("/mcp", (req, res) => {
    if (req.headers.authorization !== `Bearer ${accessToken}`) {
      res.set("WWW-Authenticate", `Bearer resource_metadata="${origin}/.well-known/oauth-protected-resource"`)
      res.sendStatus(401)
      return
    }
    requests.authenticated = true
    if (req.body.method !== "initialize") {
      res.sendStatus(202)
      return
    }
    res.json({
      jsonrpc: "2.0",
      id: req.body.id,
      result: {
        protocolVersion: req.body.params.protocolVersion,
        capabilities: {},
        serverInfo: { name: "OAuth test", version: "1.0.0" },
      },
    })
  })

  return oauth
}

const test = base.extend<{ oauth: Awaited<ReturnType<typeof startOAuthServer>> }>({
  // eslint-disable-next-line no-empty-pattern
  oauth: async ({}, use) => {
    const oauth = await startOAuthServer()
    try {
      await use(oauth)
    } finally {
      await oauth.dispose()
    }
  },
  codeServer: async ({ oauth }, use) => {
    const codeServer = new CodeServer(
      "MCP OAuth redirect URI",
      ["--disable-workspace-trust", `--mcp-oauth-redirect-uri=${oauth.redirectUri}`],
      // The OAuth fixture shares the test browser's localhost.
      { VSCODE_PROXY_URI: "http://127.0.0.1:{{port}}/" },
      undefined,
    )
    try {
      const dir = path.join(await codeServer.workspaceDir, ".vscode")
      await fs.mkdir(dir, { recursive: true })
      await fs.writeFile(
        path.join(dir, "mcp.json"),
        JSON.stringify({ servers: { "OAuth test": { type: "http", url: oauth.resource } } }, null, 2),
      )
      await use(codeServer)
    } finally {
      await codeServer.close()
    }
  },
})

test("uses the configured MCP OAuth redirect URI throughout sign-in", async ({ oauth, codeServerPage }) => {
  const { page } = codeServerPage
  oauth.callbackOrigin = new URL(page.url()).origin
  await codeServerPage.navigateMenus(["File", "Open File..."])
  const input = page.locator(".quick-input-widget .quick-input-box input")
  await input.fill(path.join(await codeServerPage.workspaceDir, ".vscode/mcp.json"))
  await input.press("Enter")
  await page.getByRole("button", { name: "Start", exact: true }).click()

  const allow = page.getByRole("button", { name: "Allow", exact: true })
  await expect(allow).toBeVisible()
  expect(oauth.requests.registration).toMatchObject({ redirect_uris: [oauth.redirectUri] })
  await allow.click()

  await expect.poll(() => oauth.requests.authorization?.get("redirect_uri")).toBe(oauth.redirectUri)
  await expect
    .poll(() => oauth.requests.token)
    .toMatchObject({
      grant_type: "authorization_code",
      code: "test-code",
      redirect_uri: oauth.redirectUri,
    })
  await expect.poll(() => oauth.requests.authenticated).toBe(true)
})
