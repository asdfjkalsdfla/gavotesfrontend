#!/usr/bin/env bash
set -euo pipefail

CLIENT_DIR="build/client"

# Content-hashed JS/CSS bundles: cache aggressively as immutable
aws s3 sync "${CLIENT_DIR}/assets/" s3://georgiavotesvisual/assets/ \
  --cache-control "public, max-age=31536000, immutable"

# Shapefiles and demographics rarely change: long-term immutable cache
if [ -d "${CLIENT_DIR}/static/shapeFiles" ]; then
  aws s3 sync "${CLIENT_DIR}/static/shapeFiles/" s3://georgiavotesvisual/static/shapeFiles/ \
    --cache-control "public, max-age=31536000, immutable"
fi
if [ -d "${CLIENT_DIR}/static/demographics" ]; then
  aws s3 sync "${CLIENT_DIR}/static/demographics/" s3://georgiavotesvisual/static/demographics/ \
    --cache-control "public, max-age=31536000, immutable"
fi

# Election and absentee JSON data: short TTL with stale-while-revalidate
if [ -d "${CLIENT_DIR}/static" ]; then
  aws s3 sync "${CLIENT_DIR}/static/" s3://georgiavotesvisual/static/ \
    --exclude "shapeFiles/*" \
    --exclude "demographics/*" \
    --cache-control "public, max-age=300, stale-while-revalidate=86400"
fi

# Prerendered HTML pages & SPA fallback shell: always revalidate
aws s3 sync "${CLIENT_DIR}/" s3://georgiavotesvisual/ \
  --exclude "*" \
  --include "*.html" \
  --exclude "static/*" \
  --delete \
  --cache-control "public, max-age=0, must-revalidate"

# Other root files (icons, manifest, robots.txt, sitemap.xml)
aws s3 sync "${CLIENT_DIR}/" s3://georgiavotesvisual/ \
  --exclude "assets/*" \
  --exclude "static/*" \
  --exclude "*.html" \
  --exclude "pages.json" \
  --cache-control "public, max-age=86400"

aws cloudfront create-invalidation \
  --distribution-id EE4GWZ043VGRF \
  --paths "/" "/maps*" "/table*" "/scatter*" "/counties" "/counties/*" "/precincts/*" "/_shell.html" "/sitemap.xml" "/robots.txt" "/static/*"
