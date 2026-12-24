#!/bin/sh
# Lädt die Windows-Varianten der nativen Bibliotheken (nötig beim Bauen unter Linux/macOS).
set -e
cd "$(dirname "$0")/.."
for p in @koromix/koffi-win32-x64:koffi @duckdb/node-bindings-win32-x64:@duckdb/node-bindings; do
  name=${p%:*}; base=${p#*:}
  v=$(node -p "require('./node_modules/$base/package.json').version")
  mkdir -p "node_modules/$name"
  tmp=$(mktemp -d); (cd "$tmp" && npm pack "$name@$v" >/dev/null)
  tar -xzf "$tmp"/*.tgz -C "node_modules/$name" --strip-components=1; rm -rf "$tmp"
done
