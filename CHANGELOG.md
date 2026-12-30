# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

<!-- Example:

## [9.99.999] - 9090-09-09

Code v99.99.999

### Changed
### Added
### Deprecated
### Removed
### Fixed
### Security

-->

## Unreleased

### Fixed

- PDF files now open in the built-in PDF preview instead of getting stuck on
  "Activating...".
- When opening a file from the command line and several windows have a folder
  that contains it, the window with the most deeply nested folder is used rather
  than the most recently opened one. For example, a file in a Git worktree inside
  a repository opens in the worktree's window.

## [4.151.0](https://github.com/coder/code-server/releases/tag/v4.151.0) - 2026-12-17

Code v1.151.0

### Fixed

- A malformed session cookie that looks like a password hash no longer makes
  every request fail with a 500. It is now treated as an invalid cookie.

### Changed

- Update to Code 1.151.0
- Cookies will now set `Secure` if the `Forwarded` or `X-Forwarded-Proto`
  headers indicate `https`, and will not be set when those headers indicate
  `http`. If those headers are missing or malformed, then `Secure` is set only
  when code-server itself is handling https (essentially, when using
  `--cert`). If you find code-server is or is not setting `Secure` as expected
  with your reverse proxy, check your forwarding headers.
- When checking argon2 hashes in the login cookie against the plain text
  password, if the hash has different parameters than expected, the hash is
  rejected. This is only the case when using a plain text password; hashed
  passwords are not affected.

## [4.150.0](https://github.com/coder/code-server/releases/tag/v4.150.0) - 2026-12-10

Code v1.150.0

### Changed

- Update to Code 1.150.0

## [4.149.1](https://github.com/coder/code-server/releases/tag/v4.149.1) - 2026-12-09

Code v1.149.1

### Changed

- Update to Code 1.149.1

### Added

- New flag `--app-icon` that sets the favicon and PWA icon from a PNG or SVG
  file, so an instance renamed with `--app-name` can show a matching icon.

### Fixed

- When the inner code-server process is killed by signal, exit with 128+signal
  instead of zero.
- Previously, when using `--proxy-domain`, code-server could mistakenly think a
  domain like `vscode.example.com` was a sub-domain of a proxy domain like
  `{{port}}.code.example.com`, causing it to send a cookie set to
  `code.example.com` which the browser rejects on `vscode.example.com`. The
  sub-domain matching has been fixed and now code-server will correctly set the
  domain in this scenario to `vscode.example.com`.
- The install script did not correctly detect if the npm prefix was writable and
  was always escalating to sudo. It now only does this if the npm prefix is
  actually unwritable.

## [4.149.0](https://github.com/coder/code-server/releases/tag/v4.149.0) - 2026-12-06

Code v1.149.0

### Added

- New flag `--cookie-max-age-seconds` that allows persisting the cookie beyond a
  single session.

### Changed

- Update to Code 1.149.0
- Paths proxied through the path proxy (`/proxy/{port number}/{path}`) will now
  be normalized before being proxied to the application on that port.
- When opening a file from an external command line, code-server looks for an
  existing window that has a folder open which contains that file and opens it
  there. If no windows contain the file it would error. Now, before erroring
  code-server will first check if there is a window open that has no folder
  open, and use that window as a fallback to open the file.

### Fixed

- Fix a race when opening a remote workspace for the first time that caused the
  file explorer to be empty.
- Quoted hosts in the `Forwarded` header will now work.
- Fix a race that could cause code-server to think it was inactive despite
  having web sockets actively connected. This affected both the sentinel file
  and the idle timeout.

## [4.146.0](https://github.com/coder/code-server/releases/tag/v4.146.0) - 2026-11-20

Code v1.146.0

### Changed

- Update to Code 1.146.0
- For anyone building code-server, note that we switched to pnpm to match
  upstream VS Code. npm is no longer supported for building from source.
- The NPM package no longer ships with shrinkwraps, since shrinkwrap support is
  removed in npm v12 and the pnpm switch makes generating the shrinkwraps
  difficult. Although the shrinkwrap removal makes it easier for end users to
  get updated dependencies, it also may not result in the same dependency tree
  that was tested at release and can lead to unexpected behavior. To avoid this,
  you can download the prebuilt source `package.tar.gz` from a GitHub release
  and run `pnpm install` in the unpacked root directory to build and install the
  dependencies, or build entirely from source.

### Added

- New flag `--wait` that waits for the opened files to be closed before
  returning, so `code-server --wait` can be used as `EDITOR` or `GIT_EDITOR`.
  Before, code-server's own script failed with `Unknown option --wait`, so this
  only worked when the integrated terminal found the `remote-cli` script first.
- New flag `--cookie-max-age-seconds <seconds>` that keeps the login cookie for the given
  time so you stay logged in after closing the browser. Without it the cookie
  is still a session cookie.

### Fixed

- Requests against the built-in proxy will now be rewritten correctly against
  the base URL on Windows. Previously it was trying to split the request on
  backslashes instead of forward slashes.

## [4.145.2](https://github.com/coder/code-server/releases/tag/v4.145.2) - 2026-11-07

Code v1.145.2

### Changed

- Update to Code 1.145.2

## [4.145.0](https://github.com/coder/code-server/releases/tag/v4.145.0) - 2026-11-04

Code v1.145.0

### Security

- Strip code-server's cookie from web socket requests going over the built-in
  proxy. We were already doing this for regular proxied HTTP requests, but not
  for proxied web sockets.
- Add HttpOnly to cookies to prevent them from being accessed by JavaScript
  proxied over the built-in proxy.

### Changed

- Update to Code 1.145.0

### Added

- Vietnamese locale.
- New flag `--disable-file-cache` that keeps workspace files out of the browser
  cache. It stops the webview service worker from storing them in Cache Storage
  and serves them from `/vscode-remote-resource` with `Cache-Control: no-store`.
  Extension files will still be cached.

## [4.144.0](https://github.com/coder/code-server/releases/tag/v4.144.0) - 2026-10-29

Code v1.144.0

### Changed

- Update to Code 1.144.0

### Fixed

- `--socket-fd` now works: the inherited socket is passed on to the process
  that listens, and the address is logged as `fd:<n>`. Previously code-server
  failed with `listen EEXIST` or `Server has no address`.
- The cookie domain was not being set against the shared root host of proxy
  domains when proxy domains contained template variables like `{{port}}`,
  resulting in having to sign in multiple times per domain instead of only once
  as originally intended.
- When doing the web socket origin check, if the host does not already contain a
  port, fall back to `X-Forwarded-Port`.
- Fix default ports not matching in the web socket origin check (for example
  `https://coder.com` will now match `https://coder.com:443`).

## [4.143.1](https://github.com/coder/code-server/releases/tag/v4.143.1) - 2026-10-23

Code v1.143.1

### Changed

- Update to Code 1.143.1

## [4.141.1](https://github.com/coder/code-server/releases/tag/v4.141.1) - 2026-10-23

### Security

- Update bundled Node.js to 24.22.1 to fix a remote code execution bug in the
  Brotli decoder (CVE-2026-111497).
- Reject compressed request bodies (`Content-Encoding: br`, `gzip`, or
  `deflate`) instead of decompressing them.

### Fixed

- Boolean flags in the `--flag=false` form and in the config file now respect
  being set to false.

### Added

- Turkish locale.

### Changed

- Expand values from path options in the config file that start with a tilde.

## [4.141.0](https://github.com/coder/code-server/releases/tag/v4.141.0) - 2026-10-08

Code v1.141.0

### Added

- A new `--enable-remote-storage` flag can be used to make code-server persist
  workbench storage on the remote server instead of browser storage. Use this if
  you want to share storage between multiple devices.

### Fixed

- The Typescript extension was trying to load as a browser extension even though
  we build the remote server version, causing it to fail to activate.

### Changed

- Update to Code 1.141.0

## [4.140.0](https://github.com/coder/code-server/releases/tag/v4.140.0) - 2026-10-02

Code v1.140.0

### Changed

- Update to Code 1.140.0

## [4.139.1](https://github.com/coder/code-server/releases/tag/v4.139.1) - 2026-09-26

Code v1.139.1

### Changed

- Update to Code 1.139.1

### Fixed

- `--idle-timeout-seconds` was only validated when passed as
  `--idle-timeout-seconds=<value>`; values of 60 or less passed as
  `--idle-timeout-seconds <value>` were silently accepted.

## [4.138.0](https://github.com/coder/code-server/releases/tag/v4.138.0) - 2026-09-19

Code v1.138.0

### Changed

- Update to Code 1.138.0

### Fixed

- Preserve the original path, query parameters, and fragment when rewriting
  localhost URLs through the port proxy. If `VSCODE_PROXY_URI` has any query
  parameters or fragments, those will be lost.

## [4.137.0](https://github.com/coder/code-server/releases/tag/v4.137.0) - 2026-09-11

Code v1.137.0

### Changed

- Update to Code 1.137.0

## [4.136.2](https://github.com/coder/code-server/releases/tag/v4.136.2) - 2026-09-08

Code v1.136.1

### Changed

- Update to Code 1.136.1

### Fixed

- 4.136.2 replaces a removed 4.136.1 release that had the data path incorrectly
  being set to `~/.vscode-server-oss/data`.

## [4.135.0](https://github.com/coder/code-server/releases/tag/v4.135.0) - 2026-08-27

Code v1.135.0

### Changed

- Update to Code 1.135.0

## [4.134.0](https://github.com/coder/code-server/releases/tag/v4.134.0) - 2026-08-24

Code v1.134.0

### Added

- New `--socket-fd` flag that can be used to listen on a file descriptor. In
  particular, this allows using code-server with systemd's socket activation.
- New `--vscode-option` repeatable flag that can be used to pass through options
  to VS Code. It requires `flag=value` or simply `flag` for booleans. For
  example: `--vscode-option enable-sandbox --vscode-option agents=true`. The
  `VSCODE_OPTIONS` environment variable may also be used. For example:
  `VSCODE_OPTIONS="enable-sandbox agents=true"`. Note that code-server simply
  splits this variable on spaces and is not aware of quoting.

### Changed

- Update to Code 1.134.0
- Remove `--unsafe-perm` from installation scripts. This flag results in an
  error when used with npm since v12 and has been a no-op since v7. If you are
  installing with a version of npm older than v7 as root, installation may not
  work correctly.

## [4.133.0](https://github.com/coder/code-server/releases/tag/v4.133.0) - 2026-08-17

Code v1.133.0

### Changed

- Update to Code 1.133.0

## [4.132.0](https://github.com/coder/code-server/releases/tag/v4.132.0) - 2026-08-10

Code v1.132.0

### Changed

- Update to Code 1.132.0

### Fixed

- When proxying, cookies were being decoded and re-encoded, which could cause
  issues for applications that encode differently. Cookies are now passed
  through unchanged (aside from stripping out code-server's session token).

## [4.131.0](https://github.com/coder/code-server/releases/tag/v4.131.0) - 2026-07-30

Code v1.131.0

### Changed

- Update to Code 1.131.0

## [4.130.0](https://github.com/coder/code-server/releases/tag/v4.130.0) - 2026-07-24

Code v1.130.0

### Changed

- Update to Code 1.130.0

## [4.129.0](https://github.com/coder/code-server/releases/tag/v4.129.0) - 2026-07-17

Code v1.129.0

### Changed

- Update to Code 1.129.0

## [4.128.0](https://github.com/coder/code-server/releases/tag/v4.128.0) - 2026-07-11

Code v1.128.0

### Changed

- Update to Code 1.128.0

## [4.127.0](https://github.com/coder/code-server/releases/tag/v4.127.0) - 2026-07-02

Code v1.127.0

### Changed

- Update to Code 1.127.0

## [4.126.0](https://github.com/coder/code-server/releases/tag/v4.126.0) - 2026-06-24

Code v1.126.0

### Changed

- Update to Code 1.126.0

## [4.125.0](https://github.com/coder/code-server/releases/tag/v4.125.0) - 2026-06-18

Code v1.125.0

### Changed

- Update to Code 1.125.0

## [4.124.2](https://github.com/coder/code-server/releases/tag/v4.124.2) - 2026-06-16

Code v1.124.2

### Security

- Strip code-server's session token from the cookie before proxying to a local
  port. Previously, when you used built-in password authentication, the cookie
  would be sent to the local proxied port, which meant if the service was
  malicious and not already running as your code-server user it could use the
  cookie to log into code-server and execute commands as your code-server user.

### Changed

- Update to Code 1.124.2

## [4.123.0](https://github.com/coder/code-server/releases/tag/v4.123.0) - 2026-06-03

Code v1.123.0

### Changed

- Update to Code 1.123.0
- Microsoft dropped support for armhf remotes so there will no longer be any
  builds for armhf.

## [4.122.1](https://github.com/coder/code-server/releases/tag/v4.122.1) - 2026-06-02

Code v1.122.1

### Changed

- Update to Code 1.122.1

## [4.122.0](https://github.com/coder/code-server/releases/tag/v4.122.0) - 2026-05-29

Code v1.122.0

### Changed

- Update to Code 1.122.0

### Fixed

- `--app-name` will now affect window titles within the editor (it is now used
  as the value for `${appName}` in the title template) as well as some other
  places like the help > about dialog.

### Added

- App name can now be set with the `CODE_SERVER_APP_NAME` environment variable.

## [4.121.0](https://github.com/coder/code-server/releases/tag/v4.121.0) - 2026-05-20

Code v1.121.0

### Changed

- Update to Code 1.121.0

## [4.118.0](https://github.com/coder/code-server/releases/tag/v4.118.0) - 2026-05-06

Code v1.118.0

### Changed

- Update to Code 1.118.0

## [4.117.0](https://github.com/coder/code-server/releases/tag/v4.117.0) - 2026-04-22

Code v1.117.0

### Changed

- Update to Code 1.117.0

## [4.116.0](https://github.com/coder/code-server/releases/tag/v4.116.0) - 2026-04-16

Code v1.116.0

### Changed

- Update to Code 1.116.0

## [4.115.0](https://github.com/coder/code-server/releases/tag/v4.115.0) - 2026-04-08

Code v1.115.0

### Changed

- Update to Code 1.115.0

## [4.114.1](https://github.com/coder/code-server/releases/tag/v4.114.1) - 2026-04-06

Code v1.114.0

### Changed

- Ensure native modules are built from source so they use the correct version of
  glibc. This should bring down the requirement from 2.34 back down to 2.28.

## [4.114.0](https://github.com/coder/code-server/releases/tag/v4.114.0) - 2026-04-04

Code v1.114.0

### Changed

- Update to Code 1.114.0.

## [4.113.1](https://github.com/coder/code-server/releases/tag/v4.113.1) - 2026-04-03

Code v1.113.0

This is a re-release of v4.113.0 but with the correct Node binaries for arm64
and armv7l. Previously they were packaging the amd64 Node binary due to a
mistake while refactoring CI to use more of the upstream build scripts.

## [4.113.0](https://github.com/coder/code-server/releases/tag/v4.113.0) - 2026-04-02

Code v1.113.0

### Changed

- Update to Code 1.113.0

## [4.112.0](https://github.com/coder/code-server/releases/tag/v4.112.0) - 2026-03-19

Code v1.112.0

### Changed

- Update to Code 1.112.0

## [4.111.0](https://github.com/coder/code-server/releases/tag/v4.111.0) - 2026-03-11

Code v1.111.0

### Changed

- Update to Code 1.111.0
- `--app-name` now affects the error page title.

## [4.110.1](https://github.com/coder/code-server/releases/tag/v4.110.1) - 2026-03-10

Code v1.110.1

### Changed

- Update to Code 1.110.1

## [4.110.0](https://github.com/coder/code-server/releases/tag/v4.110.0) - 2026-03-09

Code v1.110.0

### Changed

- Update to Code 1.110.0

## [4.109.5](https://github.com/coder/code-server/releases/tag/v4.109.5) - 2026-03-02

Code v1.109.5

### Changed

- Update to Code 1.109.5

## [4.109.2](https://github.com/coder/code-server/releases/tag/v4.109.2) - 2026-02-12

Code v1.109.2

### Changed

- Update to Code 1.109.2

## [4.109.0](https://github.com/coder/code-server/releases/tag/v4.109.0) - 2026-02-12

Code v1.109.0

### Changed

- Update to Code 1.109.0

## [4.108.2](https://github.com/coder/code-server/releases/tag/v4.108.2) - 2026-01-26

Code v1.108.2

### Changed

- Update to Code 1.108.2

## [4.108.1](https://github.com/coder/code-server/releases/tag/v4.108.1) - 2026-01-16

Code v1.108.1

### Changed

- Update to Code 1.108.1

## [4.108.0](https://github.com/coder/code-server/releases/tag/v4.108.0) - 2026-01-12

Code v1.108.0

### Changed

- Update to Code 1.108.0

## [4.107.1](https://github.com/coder/code-server/releases/tag/v4.107.1) - 2026-01-09

Code v1.107.1

### Changed

- Update to Code 1.107.1

## [4.107.0](https://github.com/coder/code-server/releases/tag/v4.107.0) - 2026-12-17

Code v1.107.0

### Changed

- Update to Code 1.107.0

### Added

- New `--cookie-suffix` flag that can be used to add a suffix to the cookie when
  using the built-in password authentication. You can use this to avoid
  collisions with other instances of code-server.
- Support a new property `authorizationHeaderToken` on the extension gallery
  configuration. This will be added to marketplace requests as a bearer token
  using the `Authorization` header.

## [4.106.3](https://github.com/coder/code-server/releases/tag/v4.106.3) - 2025-12-01

Code v1.106.3

### Changed

- Update to Code 1.106.3

## [4.106.2](https://github.com/coder/code-server/releases/tag/v4.106.2) - 2025-11-19

Code v1.106.2

### Changed

- Update to Code 1.106.2

## [4.106.0](https://github.com/coder/code-server/releases/tag/v4.106.0) - 2025-11-19

Code v1.106.0

### Changed

- Update to Code 1.106.0

## [4.105.1](https://github.com/coder/code-server/releases/tag/v4.105.1) - 2025-10-20

Code v1.105.1

### Changed

- Update to Code 1.105.1

## [4.105.0](https://github.com/coder/code-server/releases/tag/v4.105.0) - 2025-10-17

Code v1.105.0

### Changed

- Update to Code 1.105.0

## [4.104.3](https://github.com/coder/code-server/releases/tag/v4.104.3) - 2025-10-07

Code v1.104.3

### Changed

- Update to Code 1.104.3.

## [4.104.2](https://github.com/coder/code-server/releases/tag/v4.104.2) - 2025-09-26

Code v1.104.2

### Changed

- Update to Code 1.104.2.

## [4.104.1](https://github.com/coder/code-server/releases/tag/v4.104.1) - 2025-09-19

Code v1.104.1

### Changed

- Update to Code 1.104.1.

## [4.104.0](https://github.com/coder/code-server/releases/tag/v4.104.0) - 2025-09-15

Code v1.104.0

### Fixed

- Fix "extension not found" errors from Open VSX when trying to install the
  latest version of an extension.

### Changed

- Update to Code 1.104.0.

## [4.103.2](https://github.com/coder/code-server/releases/tag/v4.103.2) - 2025-08-25

Code v1.103.2

### Changed

- Update to Code 1.103.2.

## [4.103.1](https://github.com/coder/code-server/releases/tag/v4.103.1) - 2025-08-15

Code v1.103.1

### Changed

- Update to Code 1.103.1.

## [4.103.0](https://github.com/coder/code-server/releases/tag/v4.103.0) - 2025-08-12

Code v1.103.0

### Changed

- Update to Code 1.103.0.

## [4.102.2](https://github.com/coder/code-server/releases/tag/v4.102.2) - 2025-07-24

Code v1.102.2

### Changed

- Update to Code 1.102.2.

## [4.102.1](https://github.com/coder/code-server/releases/tag/v4.102.1) - 2025-07-17

Code v1.102.1

### Changed

- Update to Code 1.102.1.

## [4.102.0](https://github.com/coder/code-server/releases/tag/v4.102.0) - 2025-07-16

Code v1.102.0

### Changed

- Update to Code 1.102.0.

### Added

- Custom strings can be configured using the `--i18n` flag set to a JSON
  file. This can be used for either translation (and can be used alongside
  `--locale`) or for customizing the strings. See
  [./src/node/i18n/locales/en.json](./src/node/i18n/locales/en.json) for the
  available keys.

## [4.101.2](https://github.com/coder/code-server/releases/tag/v4.101.2) - 2025-06-25

Code v1.101.2

### Changed

- Update to Code 1.101.2.

### Fixed

- Fix web views not loading due to 401 when requesting the service worker.

## [4.101.1](https://github.com/coder/code-server/releases/tag/v4.101.1) - 2025-06-20

Code v1.101.1

### Changed

- Update to Code 1.101.1.

## [4.101.0](https://github.com/coder/code-server/releases/tag/v4.101.0) - 2025-06-20

Code v1.101.0

### Changed

- Update to Code 1.101.0.

## [4.100.3](https://github.com/coder/code-server/releases/tag/v4.100.3) - 2025-06-03

Code v1.100.3

### Changed

- Update to Code 1.100.3.

## [4.100.2](https://github.com/coder/code-server/releases/tag/v4.100.2) - 2025-05-15

Code v1.100.2

### Changed

- Update to Code 1.100.2.

## [4.100.1](https://github.com/coder/code-server/releases/tag/v4.100.1) - 2025-05-13

Code v1.100.1

### Changed

- Update to Code 1.100.1.

## [4.100.0](https://github.com/coder/code-server/releases/tag/v4.100.0) - 2025-05-12

Code v1.100.0

### Added

- Trusted domains for links can now be set at run-time by configuring
  `linkProtectionTrustedDomains` in the `lib/vscode/product.json` file or via
  the `--link-protection-trusted-domains` flag.

### Changed

- Update to Code 1.100.0.
- Disable extension signature verification, which previously was skipped by
  default (the package used for verification is not available to OSS builds of
  VS Code) but now reportedly throws hard errors making it impossible to install
  extensions.

### Fixed

- Flags with repeatable options now work via the config file.

## [4.99.4](https://github.com/coder/code-server/releases/tag/v4.99.4) - 2025-05-02

Code v1.99.3

### Security

- Validate that ports in the path proxy are numbers, to prevent proxying to
  arbitrary domains.

## [4.99.3](https://github.com/coder/code-server/releases/tag/v4.99.3) - 2025-04-17

Code v1.99.3

### Added

- Added `--skip-auth-preflight` flag to let preflight requests through the
  proxy.

### Changed

- Update to Code 1.99.3.

## [4.99.2](https://github.com/coder/code-server/releases/tag/v4.99.2) - 2025-04-10

Code v1.99.2

### Changed

- Update to Code 1.99.2.

## [4.99.1](https://github.com/coder/code-server/releases/tag/v4.99.1) - 2025-04-08

Code v1.99.1

### Changed

- Update to Code 1.99.1.

## [4.99.0](https://github.com/coder/code-server/releases/tag/v4.99.0) - 2025-04-07

Code v1.99.0

### Changed

- Update to Code 1.99.0.

## [4.98.0](https://github.com/coder/code-server/releases/tag/v4.98.0) - 2025-03-07

Code v1.98.0

### Changed

- Update to Code 1.98.0.

## [4.97.2](https://github.com/coder/code-server/releases/tag/v4.96.4) - 2025-02-18

Code v1.97.2

### Added

- Added back macOS amd64 builds.

### Changed

- Update to Code 1.97.2.
- Softened dark mode login page colors.

## [4.96.4](https://github.com/coder/code-server/releases/tag/v4.96.4) - 2025-01-20

Code v1.96.4

### Changed

- Update to Code 1.96.4.

## [4.96.2](https://github.com/coder/code-server/releases/tag/v4.96.2) - 2024-12-20

Code v1.96.2

### Changed

- Update to Code 1.96.2.

## [4.96.1](https://github.com/coder/code-server/releases/tag/v4.96.1) - 2024-12-18

Code v1.96.1

### Added

- Dark color scheme for login and error pages.

### Changed

- Update to Code 1.96.1.

## [4.95.3](https://github.com/coder/code-server/releases/tag/v4.95.3) - 2024-11-18

Code v1.95.3

### Changed

- Update to Code 1.95.3.

## [4.95.2](https://github.com/coder/code-server/releases/tag/v4.95.2) - 2024-11-12

Code v1.95.2

### Changed

- Update to Code 1.95.2.

## [4.95.1](https://github.com/coder/code-server/releases/tag/v4.95.1) - 2024-11-06

Code v1.95.1

### Changed

- Update to Code 1.95.1.

## [4.93.1](https://github.com/coder/code-server/releases/tag/v4.93.1) - 2024-09-23

Code v1.93.1

### Changed

- Updated to Code 1.93.1.

### Added

- Added `--abs-proxy-base-path` flag for when code-server is not at the root.

## [4.92.2](https://github.com/coder/code-server/releases/tag/v4.92.2) - 2024-08-19

Code v1.92.2

### Breaking changes

- Dropped a patch that changed the compile target from es2022 to es2020 because
  it no longer works with the way VS Code uses static properties. This may break
  older browsers, so those browsers will either have to be updated or use an
  older version of code-server.

### Changed

- Updated to Code 1.92.2.

## [4.91.0](https://github.com/coder/code-server/releases/tag/v4.91.0) - 2024-07-10

Code v1.91.0

### Changed

- Updated to Code 1.91.0.

## [4.90.3](https://github.com/coder/code-server/releases/tag/v4.90.3) - 2024-06-21

Code v1.90.2

### Changed

- Updated to Code 1.90.2.

### Fixed

- When the log gets rotated it will no longer incorrectly be moved to a new
  directory created in the current working directory named with a date.
  Instead, the file itself is prepended with the date and kept in the same
  directory, as originally intended.

## [4.90.2](https://github.com/coder/code-server/releases/tag/v4.90.2) - 2024-06-14

Code v1.90.1

### Changed

- Updated to Code 1.90.1.

## [4.90.1](https://github.com/coder/code-server/releases/tag/v4.90.1) - 2024-06-12

Code v1.90.0

### Fixed

- Cache a call to get CPU information used in telemetry that could result in a
  lack responsiveness if it was particularly slow.

## [4.90.0](https://github.com/coder/code-server/releases/tag/v4.90.0) - 2024-06-11

Code v1.90.0

### Changed

- Updated to Code 1.90.0.
- Updated Node to 20.11.1.

### Added

- Send contents to the clipboard in the integrated terminal by piping to
  `code-server --stdin-to-clipboard` or `code-server -c`.

  You may want to make this an alias:

  ```
  alias xclip="code-server --stdin-to-clipboard"
  echo -n "hello world" | xclip
  ```

## [4.89.1](https://github.com/coder/code-server/releases/tag/v4.89.1) - 2024-04-14

Code v1.89.1

### Changed

- Updated to Code 1.89.1.

## [4.89.0](https://github.com/coder/code-server/releases/tag/v4.89.0) - 2024-04-08

Code v1.89.0

### Changed

- Updated to Code 1.89.0.

## [4.23.1](https://github.com/coder/code-server/releases/tag/v4.23.1) - 2024-04-15

Code v1.88.1

### Changed

- Updated to Code 1.88.1.

## [4.23.0](https://github.com/coder/code-server/releases/tag/v4.23.0) - 2024-04-08

Code v1.88.0

### Changed

- Updated to Code 1.88.0.
- Updated Node to 18.18.2.

### Fixed

- Fix masking the exit code when failing to install extensions on the command
  line outside the integrated terminal. Installing extensions inside the
  integrated terminal still masks the exit code and is an upstream bug.

## [4.22.1](https://github.com/coder/code-server/releases/tag/v4.22.1) - 2024-03-14

Code v1.87.2

### Changed

- Updated to Code 1.87.2.
- Enable keep-alive for proxy agent.

## [4.22.0](https://github.com/coder/code-server/releases/tag/v4.22.0) - 2024-03-03

Code v1.87.0

### Changed

- Updated to Code 1.87.0.

## [4.21.2](https://github.com/coder/code-server/releases/tag/v4.21.2) - 2024-02-28

Code v1.86.2

### Changed

- Updated to Code 1.86.2.

## [4.21.1](https://github.com/coder/code-server/releases/tag/v4.21.1) - 2024-02-09

Code v1.86.1

### Changed

- Updated to Code 1.86.1.
- Updated to Node 18.17.1.

### Added

- Docker images for Fedora and openSUSE.

## [4.21.0](https://github.com/coder/code-server/releases/tag/v4.21.0) - 2024-02-05

Code v1.86.0

### Changed

- Updated to Code 1.86.0.

## [4.20.1](https://github.com/coder/code-server/releases/tag/v4.20.1) - 2024-01-22

Code v1.85.2

### Changed

- Updated to Code 1.85.2.

### Fixed

- Query variables are no longer double-encoded when going over the path proxy.

## [4.20.0](https://github.com/coder/code-server/releases/tag/v4.20.0) - 2023-12-21

Code v1.85.1

### Added

- New flag `--disable-file-uploads` to disable uploading files to the remote by
  drag and drop and to disable opening local files via the "show local" button
  in the file open prompt. Note that you can still open local files by drag and
  dropping the file onto the editor pane.
- Added `wget` to the release image.

### Changed

- Updated to Code 1.85.1.
- The `--disable-file-downloads` flag will now disable the "show local" button
  in the file save prompt as well.
- Debian release image updated to use Bookworm.

## [4.19.1](https://github.com/coder/code-server/releases/tag/v4.19.1) - 2023-11-29

Code v1.84.2

### Fixed

- Fixed an issue where parts of the editor would not load (like the file
  explorer, source control, etc) when using a workspace file.

## [4.19.0](https://github.com/coder/code-server/releases/tag/v4.19.0) - 2023-11-18

Code v1.84.2

### Changed

- Updated to Code 1.84.2.

## [4.18.0](https://github.com/coder/code-server/releases/tag/v4.18.0) - 2023-10-20

Code v1.83.1

### Changed

- Updated to Code 1.83.1.

## [4.17.1](https://github.com/coder/code-server/releases/tag/v4.17.1) - 2023-09-29

Code v1.82.2

### Fixed

- Make secret storage persistent. For example, logging in with GitHub should
  persist between browser refreshes and code-server restarts.
- Issues with argon2 on arm builds should be fixed now.

## [4.17.0](https://github.com/coder/code-server/releases/tag/v4.17.0) - 2023-09-22

Code v1.82.2

### Added

- Japanese locale.
- `CODE_SERVER_HOST` environment variable.

### Changed

- Update to Code 1.82.2. This includes an update to Node 18, which also means
  that the minimum glibc is now 2.28. If you need to maintain a lower glibc then
  you can take a version of Node 18 that is compiled with a lower glibc and use
  that to build code-server (or at a minimum rebuild the native modules).
- Display paths to config files in full rather than abbreviated. If you have
  trouble with the password not working please update and make sure the
  displayed config paths are what you expect.

### Fixed

- Fix some dependency issues for the standalone arm64 and armv7l releases. If
  you had issues with missing or failing modules please try these new builds.

## [4.16.1](https://github.com/coder/code-server/releases/tag/v4.16.1) - 2023-07-31

Code v1.80.2

### Changed

- Updated to Code 1.80.2.

## [4.16.0](https://github.com/coder/code-server/releases/tag/v4.16.0) - 2023-07-28

Code v1.80.1

### Added

- `--disable-proxy` flag. This disables the domain and path proxies but it does
  not disable the ports panel in Code. That can be disabled by using
  `remote.autoForwardPorts=false` in your settings.

## [4.15.0](https://github.com/coder/code-server/releases/tag/v4.15.0) - 2023-07-21

Code v1.80.1

### Changed

- Updated to Code 1.80.1.

### Added

- `--trusted-origin` flag for specifying origins that you trust but do not
  control (for example a reverse proxy).

Code v1.79.2

## [4.14.1](https://github.com/coder/code-server/releases/tag/v4.14.1) - 2023-06-26

Code v1.79.2

### Security

- Remove extra write permissions on the Node binary bundled with the linux-amd64
  tarball. If you extract the tar without a umask this could mean the Node
  binary would be unexpectedly writable.

### Fixed

- Inability to launch multiple instances of code-server for different users.

### Added

- `--session-socket` CLI flag to configure the location of the session socket.
  By default it will be placed in `<user data dir>/code-server-ipc.sock`.

## [4.14.0](https://github.com/coder/code-server/releases/tag/v4.14.0) - 2023-06-16

Code v1.79.2

### Added

- `--domain-proxy` now supports `{{port}}` and `{{host}}` template variables.

### Changed

- Updated to Code 1.79.2
- Files opened from an external terminal will now open in the most closely
  related window rather than in the last opened window.

## [4.13.0](https://github.com/coder/code-server/releases/tag/v4.13.0) - 2023-05-19

Code v1.78.2

### Changed

- Updated to Code 1.78.2.

### Fixed

- Proxying files that contain non-ASCII characters.
- Origin check when X-Forwarded-Host contains comma-separated hosts.

## [4.12.0](https://github.com/coder/code-server/releases/tag/v4.12.0) - 2023-04-21

Code v1.77.3

### Changed

- Updated to Code 1.77.3
- Ports panel will use domain-based proxy (instead of the default path-based
  proxy) when set via --proxy-domain.
- Apply --app-name to the PWA title.

### Added

- Thai translation for login page.
- Debug logs around the origin security check. If you are getting forbidden
  errors on web sockets please run code-server with `--log debug` to see why the
  requests are being blocked.

## [4.11.0](https://github.com/coder/code-server/releases/tag/v4.11.0) - 2023-03-16

Code v1.76.1

### Changed

- Updated to Code 1.76.1

## [4.10.1](https://github.com/coder/code-server/releases/tag/v4.10.1) - 2023-03-04

Code v1.75.1

### Security

Added an origin check to web sockets to prevent cross-site hijacking attacks on
users using older or niche browser that do not support SameSite cookies and
attacks across sub-domains that share the same root domain.

The check requires the host header to be set so if you use a reverse proxy
ensure it forwards that information otherwise web sockets will be blocked.

## [4.10.0](https://github.com/coder/code-server/releases/tag/v4.10.0) - 2023-02-15

Code v1.75.1

### Changed

- Updated to Code 1.75.1

### Removed

- Removed `--link` (was deprecated over thirteen months ago in 4.0.1).

## [4.9.1](https://github.com/coder/code-server/releases/tag/v4.9.1) - 2022-12-15

Code v1.73.1

### Changed

- Updated a couple steps in the build and release process to ensure we're using
  `npm` and `yarn` consistently depending on the step.

### Fixed

- Fixed an issue with code-server version not displaying in the Help > About window.
- Fixed terminal not loading on macOS clients.

## [4.9.0](https://github.com/coder/code-server/releases/tag/v4.9.0) - 2022-12-06

Code v1.73.1

### Changed

- Upgraded to Code 1.73.1

### Added

- `/security.txt` added as a route with info on our security policy information thanks to @ghuntley

### Fixed

- Installing on majaro images should now work thanks to @MrPeacockNLB for
  adding the `--noconfirm` flag in `install.sh`

### Known Issues

- `--cert` on Ubuntu 22.04: OpenSSL v3 is used which breaks `pem` meaning the
  `--cert` feature will not work. [Reference](https://github.com/adobe/fetch/pull/318#issuecomment-1306070259)

## [4.8.3](https://github.com/coder/code-server/releases/tag/v4.8.3) - 2022-11-07

Code v1.72.1

### Added

- install script now supports arch-like (i.e. manjaro, endeavourous, etc.)
  architectures

### Changed

- Updated text in the Getting Started page.

## [4.8.2](https://github.com/coder/code-server/releases/tag/v4.8.2) - 2022-11-02

Code v1.72.1

### Added

- New text in the Getting Started page with info about
  `coder/coder`. This is enabled by default but can be disabled by passing the CLI
  flag `--disable-getting-started-override` or setting
  `CS_DISABLE_GETTING_STARTED_OVERRIDE=1` or
  `CS_DISABLE_GETTING_STARTED_OVERRIDE=true`.

## [4.8.1](https://github.com/coder/code-server/releases/tag/v4.8.1) - 2022-10-28

Code v1.72.1

### Fixed

- Fixed CSP error introduced in 4.8.0 that caused issues with webviews and most
  extensions.

## [4.8.0](https://github.com/coder/code-server/releases/tag/v4.8.0) - 2022-10-24

Code v1.72.1

### Added

- Support for the Ports panel which leverages code-server's built-in proxy. It
  also uses `VSCODE_PROXY_URI` where `{{port}}` is replace when forwarding a port.
  Example: `VSCODE_PROXY_URI=https://{{port}}.kyle.dev` would forward an
  application running on localhost:3000 to https://3000.kyle.dev
- Support for `--disable-workspace-trust` CLI flag
- Support for `--goto` flag to open file @ line:column
- Added Ubuntu-based images for Docker releases. If you run into issues with
  `PATH` being overwritten in Docker please try the Ubuntu image as this is a
  problem in the Debian base image.

### Changed

- Updated Code to 1.72.1

### Fixed

- Enabled `BROWSER` environment variable
- Patched `asExternalUri` to work so now extensions run inside code-server can use it

## [4.7.1](https://github.com/coder/code-server/releases/tag/v4.7.1) - 2022-09-30

Code v1.71.2

### Changed

- Updated Code to 1.71.2

### Fixed

- Fixed install script not upgrading code-server when already installed on RPM-based machines
- Fixed install script failing to gain root permissions on FreeBSD

## [4.7.0](https://github.com/coder/code-server/releases/tag/v4.7.0) - 2022-09-09

Code v1.71.0

### Changed

- Updated Code to 1.71.0

### Removed

- Dropped heartbeat patch because it was implemented upstream

### Fixed

- Add flags --unsafe-perm --legacy-peer-deps in `npm-postinstall.sh` which ensures installing with npm works correctly

## [4.6.1](https://github.com/coder/code-server/releases/tag/v4.6.1) - 2022-09-31

Code v1.70.2

### Changed

- Updated Code to 1.70.2
- Updated `argon2` to 0.29.0 which should fix issues on FreeBSD
- Updated docs to suggest using `npm` instead of `yarn`

### Removed

- Dropped database migration patch affected to 4.0.2 versions and earlier.

### Fixed

- Fixed preservation of `process.execArgv` which means you can pass `--prof` to profile code-server

## [4.6.0](https://github.com/coder/code-server/releases/tag/v4.6.0) - 2022-08-17

Code v1.70.1

### Changed

- Updated Code to 1.70.1.

### Added

- Added a heartbeat to sockets. This should prevent them from getting closed by
  reverse proxy timeouts when idle like NGINX's default 60-second timeout.

### Fixed

- Fixed logout option appearing even when authentication is disabled.

## [4.5.2](https://github.com/coder/code-server/releases/tag/v4.5.2) - 2022-08-15

Code v1.68.1

### Security

- Fixed the proxy route not performing authentication. For example if you were
  to run a development HTTP server using `python -m http.server 8000` then it
  would be accessible at `my.domain/proxy/8000/` without any authentication.

  If all of the following apply to you please update as soon as possible:
  - You run code-server with the built-in password authentication.
  - You run unprotected HTTP services on ports accessible by code-server.

### Changed

- Invoking `code-server` in the integrated terminal will now use the script that
  comes with upstream Code. This means flags like `--wait` will be
  automatically supported now. However the upstream script only has the ability
  to interact with the running code-server and cannot spawn new instances. If
  you need to spawn a new code-server from the integrated terminal please
  specify the full path to code-server's usual script (for example
  `/usr/bin/code-server`).

### Fixed

- Invoking `code-server` in the integrated terminal will now work instead of
  erroring about not finding Node.

## [4.5.1](https://github.com/coder/code-server/releases/tag/v4.5.1) - 2022-07-18

Code v1.68.1

### Changed

- We now use `release/v<0.0.0>` for the release branch name so it doesn't
  conflict with the tag name
- Added `.prettierignore` to ignore formatting files in `lib/vscode`

### Added

- Allow more comprehensive affinity config in Helm chart
- Added custom message in Homebrew PR to make sure code-server maintainers are
  tagged
- Allow setting `priorityClassName` via Helm chart
- Added troubleshooting docs to `CONTRIBUTING.md`

### Fixed

- Removed default memory limit which was set via `NODE_OPTIONS`
- Changed output in pipe to make it easier to debug code-server when doing live
  edits
- Fixed display-language patch to use correct path which broke in 4.5.0
- Fixed multiple code-server windows opening when using the code-server CLI in
  the Integrated Terminal
- Fixed Integrated Terminal not working when web base was not the root path

### Security

- Updated `glob-parent` version in dependencies

## [4.5.0](https://github.com/coder/code-server/releases/tag/v4.5.0) - 2022-06-29

Code v1.68.1

### Changed

- Updated codecov to use codecov uploader
- Moved integration tests to Jest
- Fixed docker release to only download .deb
- Upgraded to Code 1.68.1
- Install `nfpm` from GitHub
- Upgraded to TypeScript 4.6

### Added

- Added tests for `open`, `isWsl`, `handlePasswordValidation`
- Provided alternate image registry to dockerhub
- Allowed users to have scripts run on container with `ENTRYPOINTD` environment
  variable

### Fixed

- Fixed open CLI command to work on macOS

## [4.4.0](https://github.com/coder/code-server/releases/tag/v4.4.0) - 2022-05-06

Code v1.66.2

### Changed

- Refactored methods in `Heart` class and made `Heart.beat()` async to make
  testing easier.
- Upgraded to Code 1.66.2.

### Added

- Added back telemetry patch which was removed in the Code reachitecture.
- Added support to use `true` for `CS_DISABLE_FILE_DOWNLOADS` environment
  variable. This means you can disable file downloads by setting
  `CS_DISABLE_FILE_DOWNLOADS` to `true` or `1`.
- Added tests for `Heart` class.

### Fixed

- Fixed installation issue in AUR after LICENSE rename.
- Fixed issue with listening on IPv6 addresses.
- Fixed issue with Docker publish action not being able to find artifacts. Now
  it downloads the release assets from the release.

## [4.3.0](https://github.com/coder/code-server/releases/tag/v4.3.0) - 2022-04-14

Code v1.65.2

### Changed

- Excluded .deb files from release Docker image which drops the compressed and
  uncompressed size by 58% and 34%.
- Upgraded to Code 1.65.2.

### Added

- Added a new CLI flag called `--disable-file-downloads` which allows you to
  disable the "Download..." option that shows in the UI when right-clicking on a
  file. This can also set by running `CS_DISABLE_FILE_DOWNLOADS=1`.
- Aligned the dependencies for binary and npm release artifacts.

### Fixed

- Fixed the code-server version from not displaying in the Help > About dialog.
- Fixed issues with the TypeScript and JavaScript Language Features Extension
  failing to activate.
- Fixed missing files in ipynb extension.
- Fixed the homebrew release workflow.
- Fixed the Docker release workflow from not always publishing version tags.

## [4.2.0](https://github.com/coder/code-server/releases/tag/v4.2.0) - 2022-03-22

Code v1.64.2

### Added

- Added tests for `handleArgsSocketCatchError`, `setDefaults` and
  `optionDescriptions`.

### Changed

- We switched from using the fork `coder/vscode` to a submodule of
  `microsoft/vscode` + patches managed by `quilt` for how Code sits inside the
  code-server codebase.
- Upgraded to Code 1.64.2.

### Fixed

- Update popup notification through `--disable-update-check` is now fixed.
- Fixed PWA icons not loading on iPad
- Fixed the homebrew release process. Our `cdrci` bot should now automatically
  update the version as part of the release pipeline.
- Fixed titleBar color setting being ignored in PWA.

### Security

- Updated to `minimist-list`.
- Updated `cloud-agent` to `v0.2.4` which uses `nhooyr.io/webscoket` `v1.8.7`.

## [4.1.0](https://github.com/coder/code-server/releases/tag/v4.1.0) - 2022-03-03

Code v1.63.0

### Added

- Support for injecting GitHub token into Code so extensions can make use of it.
  This can be done with the `GITHUB_TOKEN` environment variable or `github-auth`
  in the config file.
- New flag `--socket-mode` allows setting the mode (file permissions) of the
  socket created when using `--socket`.
- The version of Code bundled with code-server now appears when using the
  `--version` flag. For example: `4.0.2 5cdfe74686aa73e023f8354a9a6014eb30caa7dd with Code 1.63.0`.
  If you have been parsing this flag for the version you might want to use
  `--version --json` instead as doing that will be more stable.

### Changed

- The workspace or folder passed on the CLI will now use the same redirect
  method that the last opened workspace or folder uses. This means if you use
  something like `code-server /path/to/dir` you will now get a query parameter
  added (like so: `my-domain.tld?folder=/path/to/dir`), making it easier to edit
  by hand and making it consistent with the last opened and menu open behaviors.
- The folder/workspace query parameter no longer has encoded slashes, making
  them more readable and editable by hand. This was only affecting the last
  opened behavior, not opens from the menu.

### Fixed

- Fix web sockets not connecting when using `--cert`.
- Prevent workspace state collisions when opening a workspace that shares the
  same file path with another workspace on a different machine that shares the
  same domain. This was causing files opened in one workspace to be "re-"opened
  in the other workspace when the other workspace is opened.
- Pin the Express version which should make installing from npm work again.
- Propagate signals to code-server in the Docker image which means it should
  stop more quickly and gracefully.
- Fix missing argon binaries in the standalone releases on arm machines.

## [4.0.2](https://github.com/coder/code-server/releases/tag/v4.0.2) - 2022-01-27

Code v1.63.0

### Fixed

- Unset the `BROWSER` environment variable. This fixes applications that hard
  exit when trying to spawn the helper script `BROWSER` points to because the
  file is missing. While we do include the script now we are leaving the
  variable omitted because the script does not work yet.

## [4.0.1](https://github.com/coder/code-server/releases/tag/v4.0.1) - 2022-01-04

Code v1.63.0

code-server has been rebased on upstream's newly open-sourced server
implementation (#4414).

### Changed

- Web socket compression has been made the default (when supported). This means
  the `--enable` flag will no longer take `permessage-deflate` as an option.
- The static endpoint can no longer reach outside code-server. However the
  vscode-remote-resource endpoint still can.
- OpenVSX has been made the default marketplace.
- The last opened folder/workspace is no longer stored separately in the
  settings file (we rely on the already-existing query object instead).
- The marketplace override environment variables `SERVICE_URL` and `ITEM_URL`
  have been replaced with a single `EXTENSIONS_GALLERY` variable that
  corresponds to `extensionsGallery` in Code's `product.json`.

### Added

- `VSCODE_PROXY_URI` env var for use in the terminal and extensions.

### Removed

- Extra extension directories have been removed. The `--extra-extensions-dir`
  and `--extra-builtin-extensions-dir` flags will no longer be accepted.
- The `--install-source` flag has been removed.

### Deprecated

- `--link` is now deprecated (#4562).

### Security

- We fixed a XSS vulnerability by escaping HTML from messages in the error page (#4430).

## [3.12.0](https://github.com/coder/code-server/releases/tag/v3.12.0) - 2021-09-15

Code v1.60.0

### Changed

- Upgrade Code to 1.60.0.

### Fixed

- Fix logout when using a base path (#3608).

## [3.11.1](https://github.com/coder/code-server/releases/tag/v3.11.1) - 2021-08-06

Undocumented (see releases page).

## [3.11.0](https://github.com/coder/code-server/releases/tag/v3.11.0) - 2021-06-14

Undocumented (see releases page).

## [3.10.2](https://github.com/coder/code-server/releases/tag/v3.10.2) - 2021-05-21

Code v1.56.1

### Added

- Support `extraInitContainers` in helm chart values (#3393).

### Changed

- Change `extraContainers` to support templating in helm chart (#3393).

### Fixed

- Fix "Open Folder" on welcome page (#3437).

## [3.10.1](https://github.com/coder/code-server/releases/tag/v3.10.1) - 2021-05-17

Code v1.56.1

### Fixed

- Check the logged user instead of $USER (#3330).
- Fix broken node_modules.asar symlink in npm package (#3355).
- Update cloud agent to fix version issue (#3342).

### Changed

- Use xdgBasedir.runtime instead of tmp (#3304).

## [3.10.0](https://github.com/coder/code-server/releases/tag/v3.10.0) - 2021-05-10

Code v1.56.0

### Changed

- Update to Code 1.56.0 (#3269).
- Minor connections refactor (#3178). Improves connection stability.
- Use ptyHostService (#3308). This brings us closer to upstream Code.

### Added

- Add flag for toggling permessage-deflate (#3286). The default is off so
  compression will no longer be used by default. Use the --enable flag to
  toggle it back on.

### Fixed

- Make rate limiter not count against successful logins (#3141).
- Refactor logout (#3277). This fixes logging out in some scenarios.
- Make sure directories exist (#3309). This fixes some errors on startup.

### Security

- Update dependencies with CVEs (#3223).

## Previous versions

This was added with `3.10.0`, which means any previous versions are not
documented in the changelog.

To see those, please visit the [Releases page](https://github.com/coder/code-server/releases).
