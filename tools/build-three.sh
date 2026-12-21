#!/bin/sh
# Baut vendor/three-fx.min.js: nur die three.js-Klassen, die js/fx.js nutzt (tree-shaking, minifiziert).
set -e
ROOT=$(cd "$(dirname "$0")/.." && pwd)
TMP=$(mktemp -d)
cd "$TMP"
npm pack three@0.187.0 --silent >/dev/null
tar xzf three-*.tgz
cat > entry.js <<'JS'
export { WebGLRenderer, Scene, OrthographicCamera, Mesh, PlaneGeometry, ShaderMaterial, Points, BufferGeometry, BufferAttribute, AdditiveBlending, NormalBlending, Color, Vector2, Vector3 } from './package/build/three.module.js';
JS
npx --yes esbuild@0.24.0 entry.js --bundle --minify --format=esm --legal-comments=eof --outfile="$ROOT/vendor/three-fx.min.js"
rm -rf "$TMP"
