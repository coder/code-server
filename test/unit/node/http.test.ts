import { getMockReq } from "@jest-mock/express"
import * as http from "../../../src/node/http"
import { mockLogger } from "../../utils/helpers"

describe("http", () => {
  beforeEach(() => {
    mockLogger()
  })

  afterEach(() => {
    jest.clearAllMocks()
  })

  it("should construct a relative path to the root", () => {
    expect(http.relativeRoot("/")).toStrictEqual(".")
    expect(http.relativeRoot("/foo")).toStrictEqual(".")
    expect(http.relativeRoot("/foo/")).toStrictEqual("./..")
    expect(http.relativeRoot("/foo/bar ")).toStrictEqual("./..")
    expect(http.relativeRoot("/foo/bar/")).toStrictEqual("./../..")
  })

  describe("isTrustedOrigin", () => {
    it("should match exact origins", () => {
      expect(http.isTrustedOrigin("localhost:8080", ["localhost:8080"])).toBe(true)
      expect(http.isTrustedOrigin("example.com", ["example.com"])).toBe(true)
      expect(http.isTrustedOrigin("example.com", ["other.com"])).toBe(false)
    })

    it("should match exact origins regardless of case", () => {
      expect(http.isTrustedOrigin("example.com", ["Example.com"])).toBe(true)
      expect(http.isTrustedOrigin("desktop-abc123:8080", ["DESKTOP-ABC123:8080"])).toBe(true)
    })

    it("should match the wildcard *", () => {
      expect(http.isTrustedOrigin("anything.example.com", ["*"])).toBe(true)
      expect(http.isTrustedOrigin("localhost:8080", ["*"])).toBe(true)
    })

    it("should match *.example.com wildcard (same style as --proxy-domain)", () => {
      expect(http.isTrustedOrigin("sub.example.com", ["*.example.com"])).toBe(true)
      expect(http.isTrustedOrigin("example.com", ["*.example.com"])).toBe(true)
      expect(http.isTrustedOrigin("evil.com", ["*.example.com"])).toBe(false)
      expect(http.isTrustedOrigin("example.com.evil.com", ["*.example.com"])).toBe(false)
    })

    it("should return false for an empty trusted origins list", () => {
      expect(http.isTrustedOrigin("example.com", [])).toBe(false)
    })
  })

  describe("origin", () => {
    ;[
      {
        origin: "",
        host: "",
      },
      {
        origin: "http://localhost:8080",
        host: "",
        expected: "host header is blank",
      },
      {
        origin: "http://localhost:8080",
        host: " ",
        expected: "host header is blank",
      },
      {
        origin: "http://localhost:8080",
        host: "localhost:8080",
      },
      {
        origin: "http://localhost:8080",
        host: "localhost:8081",
        expected: "does not match",
      },
      {
        origin: "https://example.com",
        host: "example.com:443", // Explicit default port.
      },
      {
        origin: "http://example.com",
        host: "example.com:80",
      },
      {
        origin: "https://example.com",
        host: "example.com:80", // Default port of the other protocol.
        expected: "does not match",
      },
      {
        origin: "https://example.com:8080",
        host: "example.com", // Missing port is not ignored.
        expected: "does not match",
      },
      {
        origin: "https://example.com",
        host: "example.com:8443",
        expected: "does not match",
      },
      {
        origin: "http://example.com:8080",
        host: "other.com",
        expected: "does not match",
      },
      {
        origin: "http://[::1]:8080",
        host: "[::1]:8080",
      },
      {
        origin: "http://[::1]:8080",
        host: "[::1]:8081",
        expected: "does not match",
      },
      {
        origin: "localhost:8080",
        host: "localhost:8080",
        expected: "does not match", // Gets parsed as host: localhost and path: 8080.
      },
      {
        origin: "test.org",
        host: "localhost:8080",
        expected: "malformed", // Parsing fails completely.
      },
      {
        origin: "http://sub.example.com",
        host: "other.com",
        trustedOrigins: ["*.example.com"],
      },
      {
        origin: "http://evil.com",
        host: "other.com",
        trustedOrigins: ["*.example.com"],
        expected: "does not match",
      },
      {
        origin: "http://sub.example.com",
        host: "other.com",
        trustedOrigins: ["*"],
      },
      {
        origin: "http://desktop-abc123:8080",
        host: "other.com",
        trustedOrigins: ["DESKTOP-ABC123:8080"],
      },
    ].forEach((test) => {
      ;[
        ["host", test.host],
        ["x-forwarded-host", test.host],
        ["x-forwarded-host", `${test.host}, ${test.host}`],
        ["forwarded", `host=${test.host}, proto=http, for=127.0.0.1`],
        ["forwarded", `for=127.0.0.1;proto=http;host=${test.host}`],
        ["forwarded", `proto=http;host=${test.host}, for=127.0.0.1`],
        ["forwarded", `for="127.0.0.1:8080";proto=http;host="${test.host}"`],
      ].forEach(([key, value]) => {
        it(`${test.origin} -> [${key}: ${value}]`, () => {
          const req = getMockReq({
            originalUrl: "localhost:8080",
            headers: {
              origin: test.origin,
              [key]: value,
            },
            args: {
              "trusted-origins": (test as { trustedOrigins?: string[] }).trustedOrigins,
            },
          })
          if (typeof test.expected === "string") {
            expect(() => http.authenticateOrigin(req)).toThrow(test.expected)
          } else {
            expect(() => http.authenticateOrigin(req)).not.toThrow()
          }
        })
      })
    })

    describe("x-forwarded-port", () => {
      ;[
        {
          origin: "https://example.com:8080",
          headers: { "x-forwarded-host": "example.com", "x-forwarded-port": "8080" },
        },
        {
          origin: "https://example.com",
          headers: { "x-forwarded-host": "example.com", "x-forwarded-port": "443" },
        },
        {
          origin: "http://[::1]:8080",
          headers: { "x-forwarded-host": "[::1]", "x-forwarded-port": "8080" },
        },
        {
          origin: "https://example.com:8080",
          headers: { "x-forwarded-host": "example.com", "x-forwarded-port": "8080, 443" },
        },
        {
          origin: "https://example.com:8080",
          headers: { "x-forwarded-host": "example.com", "x-forwarded-port": "8081" },
          expected: "does not match",
        },
        {
          origin: "https://example.com:8080",
          headers: { "x-forwarded-host": "example.com:8081", "x-forwarded-port": "8080" },
          expected: "does not match", // The port in the host wins.
        },
        {
          origin: "https://example.com:8080",
          headers: { "x-forwarded-host": "example.com", "x-forwarded-port": "foo" },
          expected: "does not match",
        },
        {
          origin: "https://example.com:8080",
          headers: { host: "example.com", "x-forwarded-port": "8080" },
          expected: "does not match", // Only used with X-Forwarded-Host.
        },
        {
          origin: "https://example.com:8080",
          headers: { forwarded: "host=example.com", "x-forwarded-port": "8080" },
          expected: "does not match",
        },
      ].forEach((test) => {
        it(`${test.origin} -> ${JSON.stringify(test.headers)}`, () => {
          const req = getMockReq({
            originalUrl: "localhost:8080",
            headers: {
              origin: test.origin,
              ...test.headers,
            },
            args: {},
          })
          if (typeof test.expected === "string") {
            expect(() => http.authenticateOrigin(req)).toThrow(test.expected)
          } else {
            expect(() => http.authenticateOrigin(req)).not.toThrow()
          }
        })
      })

      it("should not add the port to the host for other uses", () => {
        const req = getMockReq({
          headers: { "x-forwarded-host": "code-8080.example.com", "x-forwarded-port": "443" },
        })
        expect(http.getHost(req)).toBe("code-8080.example.com")
      })
    })
  })

  describe("getCookieOptions", () => {
    const tests: {
      // Used as the value for X-Forwarded-Proto if set.
      xForward?: string | string[]
      // Used as the value for Forwarded if set.
      forward?: string | string[]
      // Whether the cookie is expected to be secure.  If not set, default to
      // true or false depending on whether the request itself is https or http.
      secure?: boolean
    }[] = [
      // No headers, fall back to req.secure.
      {},

      // Invalid X-Forwarded-Proto, fall back to req.secure.
      { xForward: "" },
      { xForward: " " },
      { xForward: "invalid" },

      // Invalid X-Forwarded-Proto, and only the first header is used.  Fall
      // back to req.secure.
      { xForward: ["invalid", "https"] },
      { xForward: ["", "https"] },
      { xForward: [" ", "https"] },
      { xForward: "invalid,https" },
      { xForward: ",https" },
      { xForward: " ,https" },

      // Valid X-Forwarded-Proto, first value is used as-is.
      { xForward: "https", secure: true },
      { xForward: "HTTPS", secure: true },
      { xForward: "http", secure: false },
      { xForward: ["https", "http"], secure: true },
      { xForward: ["http", "https"], secure: false },
      { xForward: ["https", "invalid"], secure: true },
      { xForward: ["https", ""], secure: true },
      { xForward: ["https", " "], secure: true },
      { xForward: "https,http", secure: true },
      { xForward: "http,https", secure: false },
      { xForward: "https,invalid", secure: true },
      { xForward: "https,", secure: true },
      { xForward: "https, ", secure: true },

      // Invalid Forwarded, and only the first value and header is used.  Fall
      // back to req.secure.
      { forward: "proto=,proto=https" },
      { forward: "proto= ,proto=https" },
      { forward: "proto=;proto=https" },
      { forward: "proto= ;proto=https" },
      { forward: ["proto=", "proto=https"] },
      { forward: ["proto= ", "proto=https"] },
      { forward: 'proto="https' }, // No closing quote

      // Valid Forwarded, and only the first value and header is used.
      { forward: "proto=http", secure: false },
      { forward: "proto=https", secure: true },
      { forward: "proto=HTTPS", secure: true },
      { forward: ["proto=https", "proto=http"], secure: true },
      { forward: ["proto=http", "proto=https"], secure: false },
      { forward: ["proto=https", "proto=invalid"], secure: true },
      { forward: ["proto=https", "proto="], secure: true },
      { forward: ["proto=https", "proto= "], secure: true },
      { forward: "proto=https,proto=http", secure: true },
      { forward: "proto=http,proto=https", secure: false },
      { forward: "proto=https,proto=invalid", secure: true },
      { forward: "proto=https;proto=http", secure: true },
      { forward: "proto=http;proto=https", secure: false },
      { forward: "proto=https;proto=invalid", secure: true },
      { forward: "proto=https;proto=", secure: true },
      { forward: "proto=https;proto= ", secure: true },

      // Valid Forwarded, value is trimmed and quotes are removed.
      { forward: 'proto="https"', secure: true },
      { forward: "proto= https ", secure: true },
      { forward: 'proto= " https " ', secure: true },

      // Proto is found among multiple Forwarded keys, but still only in the
      // first header.
      { forward: "for=127.0.0.1;host=test.com;proto=https", secure: true },
      { forward: "for=127.0.0.1;host=test.com,proto=https" },
      { forward: "proto=https,for=127.0.0.1;host=test.com", secure: true },
      { forward: "host=test.com ; proto= https ; for=127.0.0.1", secure: true },

      // Prefer Forwarded over X-Forwarded-Proto.
      { xForward: "invalid", forward: "proto=https", secure: true },
      { xForward: "http", forward: "proto=https", secure: true },
      { xForward: "https", forward: "proto=http", secure: false },

      // Fall back to X-Forwarded-Proto when Forwarded is invalid.
      { xForward: "https", forward: "proto=invalid", secure: true },
      { xForward: "https", forward: "proto=", secure: true },
      { xForward: "https", forward: "proto= ", secure: true },

      // Fall back to req.secure when both headers are invalid.
      { xForward: "invalid", forward: "proto=invalid" },
    ]

    tests.forEach((test) => {
      const headers: Record<string, string | string[]> = {}
      if (typeof test.xForward !== "undefined") {
        headers["x-forwarded-proto"] = test.xForward
      }
      if (typeof test.forward !== "undefined") {
        headers["forwarded"] = test.forward
      }
      describe(JSON.stringify(headers), () => {
        ;[true, false].forEach((secure) => {
          it(secure ? "https" : "http", () => {
            const req = getMockReq({
              headers,
              args: {},
              secure,
            })
            const opts = http.getCookieOptions(req)
            const expected = typeof test.secure !== "undefined" ? test.secure : secure
            expect(opts).toEqual(expect.objectContaining({ secure: expected }))
          })
        })
      })
    })
  })

  describe("getCookieDomain", () => {
    it("should use the proxy domain for the cookie", () => {
      const proxyDomains = ["{{port}}.example.com", "code-{{port}}.test.com"]
      expect(http.getCookieDomain("example.com", proxyDomains)).toBe("example.com")
      expect(http.getCookieDomain("8080.example.com", proxyDomains)).toBe("example.com")
      expect(http.getCookieDomain("8080.example.com:443", proxyDomains)).toBe("example.com")
      expect(http.getCookieDomain("code-8080.test.com", proxyDomains)).toBe("test.com")
    })

    it("should use the highest level proxy domain", () => {
      const proxyDomains = ["{{port}}.test.example.com", "{{port}}.example.com"]
      expect(http.getCookieDomain("test.example.com", proxyDomains)).toBe("example.com")
      expect(http.getCookieDomain("8080.test.example.com", proxyDomains)).toBe("example.com")
    })

    it("should use the host when no proxy domain matches", () => {
      expect(http.getCookieDomain("code.other.com", ["{{port}}.example.com"])).toBe("code.other.com")
      expect(http.getCookieDomain("8080.example.com", ["{{port}}.{{host}}"])).toBe("8080.example.com")
      expect(http.getCookieDomain("8080.example.com", [])).toBe("8080.example.com")
    })

    it("should only use a proxy domain the host is on", () => {
      expect(http.getCookieDomain("vscode.example.com", ["{{port}}.code.example.com"])).toBe("vscode.example.com")
      expect(http.getCookieDomain("notexample.com", ["{{port}}.example.com"])).toBe("notexample.com")
      expect(http.getCookieDomain("8080.code.example.com", ["{{port}}.code.example.com"])).toBe("code.example.com")
    })

    it("should not set a domain for localhost or IP addresses", () => {
      const proxyDomains = ["{{port}}.example.com"]
      expect(http.getCookieDomain("localhost:8080", proxyDomains)).toBe(undefined)
      expect(http.getCookieDomain("127.0.0.1:8080", proxyDomains)).toBe(undefined)
      expect(http.getCookieDomain("8080.dev.localhost", proxyDomains)).toBe(undefined)
    })
  })

  describe("constructRedirectPath", () => {
    it("should preserve slashes in queryString so they are human-readable", () => {
      const mockReq = getMockReq({
        originalUrl: "localhost:8080",
      })
      const mockQueryParams = { folder: "/Users/jp/dev/coder" }
      const mockTo = ""
      const actual = http.constructRedirectPath(mockReq, mockQueryParams, mockTo)
      const expected = "./?folder=/Users/jp/dev/coder"
      expect(actual).toBe(expected)
    })
    it("should use an empty string if no query params", () => {
      const mockReq = getMockReq({
        originalUrl: "localhost:8080",
      })
      const mockQueryParams = {}
      const mockTo = ""
      const actual = http.constructRedirectPath(mockReq, mockQueryParams, mockTo)
      const expected = "./"
      expect(actual).toBe(expected)
    })
    it("should append the 'to' path relative to the originalUrl", () => {
      const mockReq = getMockReq({
        originalUrl: "localhost:8080",
      })
      const mockQueryParams = {}
      const mockTo = "vscode"
      const actual = http.constructRedirectPath(mockReq, mockQueryParams, mockTo)
      const expected = "./vscode"
      expect(actual).toBe(expected)
    })
    it("should append append queryParams after 'to' path", () => {
      const mockReq = getMockReq({
        originalUrl: "localhost:8080",
      })
      const mockQueryParams = { folder: "/Users/jp/dev/coder" }
      const mockTo = "vscode"
      const actual = http.constructRedirectPath(mockReq, mockQueryParams, mockTo)
      const expected = "./vscode?folder=/Users/jp/dev/coder"
      expect(actual).toBe(expected)
    })
  })
})
