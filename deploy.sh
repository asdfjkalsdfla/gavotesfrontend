#!/usr/bin/env bash
set -euo pipefail

# Content-hashed JS/CSS bundles: cache aggressively as immutable
aws s3 sync build/assets/ s3://georgiavotesvisual/assets/ \
  --cache-control "public, max-age=31536000, immutable"

# Shapefiles and 2020 demographics rarely change: long-term immutable cache
if [ -d build/static/shapeFiles ]; then
  aws s3 sync build/static/shapeFiles/ s3://georgiavotesvisual/static/shapeFiles/ \
    --cache-control "public, max-age=31536000, immutable"
fi
if [ -d build/static/demographics ]; then
  aws s3 sync build/static/demographics/ s3://georgiavotesvisual/static/demographics/ \
    --cache-control "public, max-age=31536000, immutable"
fi

# Election and absentee JSON data: short TTL with stale-while-revalidate
if [ -d build/static ]; then
  aws s3 sync build/static/ s3://georgiavotesvisual/static/ \
    --exclude "shapeFiles/*" \
    --exclude "demographics/*" \
    --cache-control "public, max-age=300, stale-while-revalidate=86400"
fi

# Other root files (icons, manifest, sitemap, etc.)
aws s3 sync build/ s3://georgiavotesvisual/ \
  --exclude "assets/*" \
  --exclude "static/*" \
  --exclude "index.html" \
  --cache-control "public, max-age=86400"

# index.html: always revalidate so browsers pick up new hashed bundles immediately
aws s3 cp build/index.html s3://georgiavotesvisual/index.html \
  --cache-control "public, max-age=0, must-revalidate"

aws cloudfront create-invalidation --distribution-id EE4GWZ043VGRF --paths "/index.html" "/static/*"
