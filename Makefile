PNPM    ?= pnpm
VERSION ?= 4.149.0

# Default target
.DEFAULT_GOAL := build-server

.PHONY: build build-core build-server core server release run

# Build and start code-server.
run: build-server
	./release/bin/code-server --verbose --server-base-path /app/code

# Build everything: the VS Code core and the code-server server.
build: server core release
build-core: core release
build-server: server release

# Build the VS Code core,this is long time.
core:
	VERSION=$(VERSION) $(PNPM) run build:vscode

# Build the code-server server-side code and related assets.
server:
	$(PNPM) run build

# Execute the finally release build.
release:
	KEEP_MODULES=1 $(PNPM) run release
