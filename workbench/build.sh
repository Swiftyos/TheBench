#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")" && pwd)"
APP="$ROOT/build/Engineering Workbench.app"
BIN="$APP/Contents/MacOS/EngineeringWorkbench"

mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"
cp "$ROOT/Info.plist" "$APP/Contents/Info.plist"

swiftc -O   -framework AppKit   -framework Network   -framework Security   "$ROOT/Sources/ToolRegistry.swift"   "$ROOT/Sources/HTTPServer.swift"   "$ROOT/Sources/main.swift"   -o "$BIN"

chmod +x "$BIN"
echo "Built: $APP"
