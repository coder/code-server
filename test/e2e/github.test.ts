import { test as base } from "@playwright/test"
import { describe, expect, test } from "./baseFixture"
import { CodeServerPage } from "./models/CodeServer"

/**
 * The session code-server hands to the browser, which is where the built-in
 * GitHub authentication extension gets it from.
 */
async function injectedSession(codeServerPage: CodeServerPage): Promise<string | null> {
  return codeServerPage.page.locator("#vscode-workbench-auth-session").getAttribute("data-settings")
}

// These only look at what is handed to the browser so they do not need a real
// token.
describe("Fake GitHub token", [], { GITHUB_TOKEN: "fake-token" }, () => {
  test("should inject a session for each set of scopes", async ({ codeServerPage }) => {
    const session = JSON.parse((await injectedSession(codeServerPage)) || "{}")
    expect(session).toMatchObject({ providerId: "github", accessToken: "fake-token" })
    // GitHub Pull Requests.
    expect(session.scopes).toContainEqual(["read:user", "user:email", "repo"])
    expect(session.scopes).toContainEqual(["read:user", "user:email", "repo", "workflow"])
    // GitHub Actions.
    expect(session.scopes).toContainEqual(["repo", "workflow"])
  })
})

describe("Empty GitHub token", [], { GITHUB_TOKEN: "" }, () => {
  test("should not inject a session", async ({ codeServerPage }) => {
    expect(await injectedSession(codeServerPage)).toBe("")
  })
})

if (process.env.GITHUB_TOKEN) {
  describe("GitHub token", ["--disable-workspace-trust"], {}, () => {
    test("should be logged in to pull requests extension", async ({ codeServerPage }) => {
      await codeServerPage.exec("git init")
      await codeServerPage.exec("git remote add origin https://github.com/coder/code-server")
      await codeServerPage.installExtension("GitHub.vscode-pull-request-github")
      await codeServerPage.executeCommandViaMenus("View: Show Github")
      await codeServerPage.page.click("text=Sign in")
      await codeServerPage.page.click("text=Allow")
      // It should ask to select an account, one of which will be the one we
      // pre-injected.
      await expect(codeServerPage.page.locator("text=Select an account")).not.toBeVisible()
    })
  })

  describe("No GitHub token", ["--disable-workspace-trust"], { GITHUB_TOKEN: "" }, () => {
    test("should not be logged in to pull requests extension", async ({ codeServerPage }) => {
      await codeServerPage.exec("git init")
      await codeServerPage.exec("git remote add origin https://github.com/coder/code-server")
      await codeServerPage.installExtension("GitHub.vscode-pull-request-github")
      await codeServerPage.executeCommandViaMenus("View: Show Github")
      await codeServerPage.page.click("text=Sign in")
      await codeServerPage.page.click("text=Allow")
      // Since there is no account it will ask directly for the token (because
      // we are on localhost; otherwise it would initiate the oauth flow).
      await expect(codeServerPage.page.locator("text=GitHub Personal Access Token")).not.toBeVisible()
    })
  })
} else {
  base.describe("GitHub token", () => {
    base.skip("skipped because GITHUB_TOKEN is not set", () => {
      // Playwright will not show this without a function.
    })
  })
}
