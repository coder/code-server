import { logger } from "@coder/logger"
import cookieParser from "cookie-parser"
import * as express from "express"
import { promises as fs } from "fs"
import * as path from "path"
import * as tls from "tls"
import { Disposable } from "../../common/emitter"
import { getCookieSessionName, HttpCode, HttpError } from "../../common/http"
import { plural } from "../../common/util"
import { App } from "../app"
import { bundledIconPaths } from "../appIcon"
import { AuthType, DefaultedArgs } from "../cli"
import { commit, rootPath } from "../constants"
import { Heart } from "../heart"
import { redirect } from "../http"
import { CoderSettings, SettingsProvider } from "../settings"
import { UpdateProvider } from "../update"
import { getMediaMime, paths } from "../util"
import type { WebsocketRequest } from "../wsRouter"
import * as domainProxy from "./domainProxy"
import { errorHandler, wsErrorHandler } from "./errors"
import * as health from "./health"
import * as login from "./login"
import * as logout from "./logout"
import * as pathProxy from "./pathProxy"
import * as update from "./update"
import * as vscode from "./vscode"

/**
 * Register all routes and middleware.
 */
export const register = async (
  app: App,
  args: DefaultedArgs,
): Promise<{ disposeRoutes: Disposable["dispose"]; heart: Heart }> => {
  const heart = new Heart(path.join(paths.data, "heartbeat"), async () => {
    return new Promise((resolve, reject) => {
      // getConnections appears to not call the callback when there are no more
      // connections.  Feels like it must be a bug?  For now add a timer to make
      // sure we eventually resolve.
      const timer = setTimeout(() => {
        logger.debug("Node failed to respond with connections; assuming zero")
        resolve(false)
      }, 5000)
      app.server.getConnections((error, count) => {
        clearTimeout(timer)
        if (error) {
          return reject(error)
        }
        logger.debug(plural(count, `${count} active connection`))
        resolve(count > 0)
      })
    })
  })

  app.router.disable("x-powered-by")
  app.wsRouter.disable("x-powered-by")

  const basePath = args["server-base-path"] || "/"
  const router = express.Router()
  const wsRouter = express.Router()

  router.use(cookieParser())
  wsRouter.use(cookieParser())

  const settings = new SettingsProvider<CoderSettings>(path.join(args["user-data-dir"], "coder.json"))
  const updater = new UpdateProvider("https://api.github.com/repos/coder/code-server/releases/latest", settings)

  const cookieSessionName = getCookieSessionName(args["cookie-suffix"])

  const common: express.RequestHandler = (req, _, next) => {
    // /healthz|/healthz/ needs to be excluded otherwise health checks will make
    // it look like code-server is always in use.
    if (!/^\/healthz\/?$/.test(req.path)) {
      // NOTE@jsjoeio - intentionally not awaiting the .beat() call here because
      // we don't want to slow down the request.
      heart.beat()
    }

    // Add common variables routes can use.
    req.args = args
    req.heart = heart
    req.settings = settings
    req.updater = updater
    req.cookieSessionName = cookieSessionName

    next()
  }

  router.use(common)
  wsRouter.use(common)

  router.use(/.*/, async (req, res, next) => {
    // If we're handling TLS ensure all requests are redirected to HTTPS.
    if (args.cert && !(req.connection as tls.TLSSocket).encrypted) {
      return res.redirect(`https://${req.headers.host}${req.originalUrl}`)
    }
    next()
  })

  router.get(["/security.txt", "/.well-known/security.txt"], async (_, res) => {
    const resourcePath = path.resolve(rootPath, "src/browser/security.txt")
    res.set("Content-Type", getMediaMime(resourcePath))
    res.send(await fs.readFile(resourcePath))
  })

  router.get("/robots.txt", async (_, res) => {
    const resourcePath = path.resolve(rootPath, "src/browser/robots.txt")
    res.set("Content-Type", getMediaMime(resourcePath))
    res.send(await fs.readFile(resourcePath))
  })

  router.use("/", domainProxy.router)
  wsRouter.use("/", domainProxy.wsRouter.router)

  router.all("/proxy/:port{/*path}", async (req, res) => {
    await pathProxy.proxy(req, res)
  })
  wsRouter.get("/proxy/:port{/*path}", async (req) => {
    await pathProxy.wsProxy(req as unknown as WebsocketRequest)
  })
  // These two routes pass through the path directly.
  // So the proxied app must be aware it is running
  // under /absproxy/<someport>/
  router.all("/absproxy/:port{/*path}", async (req, res) => {
    await pathProxy.proxy(req, res, {
      passthroughPath: true,
      proxyBasePath: args["abs-proxy-base-path"],
    })
  })
  wsRouter.get("/absproxy/:port{/*path}", async (req) => {
    await pathProxy.wsProxy(req as unknown as WebsocketRequest, {
      passthroughPath: true,
      proxyBasePath: args["abs-proxy-base-path"],
    })
  })

  // Reject compressed request bodies so unauthenticated requests cannot reach
  // the zlib/Brotli decoders. Browsers never compress request bodies.
  router.use(express.json({ inflate: false }))
  router.use(express.urlencoded({ extended: true, inflate: false }))

  const appIcon = args["app-icon"]
  if (appIcon) {
    // Every page links to the bundled icons, including VS Code's workbench, so
    // serving the custom icon in their place replaces it everywhere.
    router.get(
      bundledIconPaths.map((iconPath) => `/_static/${iconPath}`),
      (_, res) => res.sendFile(appIcon.path, { dotfiles: "allow" }),
    )
  }

  router.use(
    "/_static",
    express.static(rootPath, {
      cacheControl: commit !== "development",
      fallthrough: false,
      setHeaders: (res, path, stat) => {
        // The service worker is served from a sub-path on the static route so
        // this is required to allow it to register a higher scope (by default
        // the browser only allows it to register from its own path or lower).
        if (path.endsWith("/serviceWorker.js")) {
          res.setHeader("Service-Worker-Allowed", `${args["server-base-path"] ?? ""}/`)
        }
      },
    }),
  )

  router.use("/healthz", health.router)
  wsRouter.use("/healthz", health.wsRouter.router)

  if (args.auth === AuthType.Password) {
    router.use("/login", login.router)
    router.use("/logout", logout.router)
  } else {
    router.all("/login", (req, res) => redirect(req, res, "/", {}))
    router.all("/logout", (req, res) => redirect(req, res, "/", {}))
  }

  router.use("/update", update.router)

  // For historic reasons we also load at /vscode because the root was replaced
  // by a plugin in v1 of Coder.  The plugin system (which was for internal use
  // only) has been removed, but leave the additional route for now.
  for (const routePrefix of ["/vscode", "/"]) {
    router.use(routePrefix, vscode.router)
    wsRouter.use(routePrefix, vscode.wsRouter.router)
  }

  router.use(() => {
    throw new HttpError("Not Found", HttpCode.NotFound)
  })

  router.use(errorHandler)
  wsRouter.use(wsErrorHandler)

  if (basePath !== "/") {
    const redirectBasePathToSlash: express.RequestHandler = (req, res, next) => {
      if (req.path === basePath) {
        return res.redirect(308, `${basePath}/${req.url.slice(basePath.length)}`)
      }
      next()
    }
    app.router.use(redirectBasePathToSlash)
  }

  app.router.use(basePath, router)
  app.wsRouter.use(basePath, wsRouter)

  return {
    disposeRoutes: () => {
      heart.dispose()
      vscode.dispose()
    },
    heart,
  }
}
