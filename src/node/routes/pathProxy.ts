import { Request, Response } from "express"
import { HttpCode, HttpError } from "../../common/http"
import { ensureProxyEnabled, authenticated, ensureAuthenticated, ensureOrigin, redirect, self } from "../http"
import { proxy as _proxy } from "../proxy"
import type { WebsocketRequest } from "../wsRouter"

const getProxyTarget = (
  req: Request,
  opts?: {
    proxyBasePath?: string
  },
): URL => {
  // If there is a base path, strip it out.
  const base = (req as any).base || ""
  // Cast since we only have one port param.
  const port = parseInt(req.params.port as string, 10)
  if (isNaN(port)) {
    throw new HttpError("Invalid port", HttpCode.BadRequest)
  }
  const basePath = (opts?.proxyBasePath || "").replace(/\/+$/, "")
  // Parsing resolves dot segments (including encoded ones like %2e%2e) so the
  // upstream receives a normalized path. The query string is left untouched.
  const target = URL.parse(`http://0.0.0.0:${port}${basePath}/${req.originalUrl.slice(base.length)}`)
  if (!target) {
    throw new HttpError("Invalid path", HttpCode.BadRequest)
  }
  // Resolving dot segments can still climb out of the configured base path, so
  // make sure the result stays inside it.
  if (basePath && target.pathname !== basePath && !target.pathname.startsWith(`${basePath}/`)) {
    throw new HttpError("Invalid path", HttpCode.BadRequest)
  }
  return target
}

export async function proxy(
  req: Request,
  res: Response,
  opts?: {
    passthroughPath?: boolean
    proxyBasePath?: string
  },
): Promise<void> {
  ensureProxyEnabled(req)

  if (req.method === "OPTIONS" && req.args["skip-auth-preflight"]) {
    // Allow preflight requests with `skip-auth-preflight` flag
  } else if (!(await authenticated(req))) {
    // If visiting the root (/:port only) redirect to the login page.
    if (!req.params.path || req.params.path === "/") {
      const to = self(req)
      return redirect(req, res, "login", {
        to: to !== "/" ? to : undefined,
      })
    }
    throw new HttpError("Unauthorized", HttpCode.Unauthorized)
  }

  // The base is used for rewriting (redirects, target).
  if (!opts?.passthroughPath) {
    ;(req as any).base = req.path.split("/").slice(0, 3).join("/")
  }

  const target = getProxyTarget(req, opts)
  req.url = target.pathname + target.search
  _proxy.web(req, res, { target: target.origin })
}

export async function wsProxy(
  req: WebsocketRequest,
  opts?: {
    passthroughPath?: boolean
    proxyBasePath?: string
  },
): Promise<void> {
  ensureProxyEnabled(req)
  ensureOrigin(req)
  await ensureAuthenticated(req)

  // The base is used for rewriting (redirects, target).
  if (!opts?.passthroughPath) {
    ;(req as any).base = req.path.split("/").slice(0, 3).join("/")
  }

  const target = getProxyTarget(req, opts)
  req.url = target.pathname + target.search
  _proxy.ws(req, req.ws, req.head, { target: target.origin })
}
