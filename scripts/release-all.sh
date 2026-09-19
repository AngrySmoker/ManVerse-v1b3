#!/usr/bin/env bash
set -euo pipefail

VERSION=${VERSION:-}
AUR_DIR=${AUR_DIR:-}
SKIP_WINDOWS=${SKIP_WINDOWS:-1}
SKIP_RPM=${SKIP_RPM:-0}
PUSH_AUR=${PUSH_AUR:-0}
PUSH_TAG=${PUSH_TAG:-0}
FORCE_TAG=${FORCE_TAG:-0}
AUR_WAIT_SECONDS=${AUR_WAIT_SECONDS:-900}
AUR_WAIT_INTERVAL=${AUR_WAIT_INTERVAL:-10}

if [[ -z "$VERSION" ]]; then
  echo "VERSION is required. Example: VERSION=2.0.0 AUR_DIR=../manverse-bin ./scripts/release-all.sh"
  exit 1
fi

if [[ ! -d ".git" ]]; then
  echo "Run this from the ManVerse repo root."
  exit 1
fi

echo "[release] Syncing version to ${VERSION}"
bun run version:sync -- --set "$VERSION"

echo "[release] Building desktop artifacts and updating packaging manifests"
VERSION="$VERSION" SKIP_WINDOWS="$SKIP_WINDOWS" SKIP_RPM="$SKIP_RPM" RELEASE_ALL=1 PUSH_TAG=0 bun run release:checklist

echo "[release] Committing release artifacts"
git add package.json app/package.json api/package.json desktop/package.json packages/*/package.json docs/ README.md packaging/ scripts/ .github/workflows
if ! git diff --cached --quiet; then
  git commit -m "chore(release): v${VERSION}"
  git push origin main
fi

if [[ "$PUSH_TAG" == "1" ]]; then
  if git rev-parse "v${VERSION}" >/dev/null 2>&1; then
    if [[ "$FORCE_TAG" == "1" ]]; then
      echo "[release] Recreating tag v${VERSION}"
      git tag -d "v${VERSION}" || true
      git push origin ":refs/tags/v${VERSION}" || true
      git tag "v${VERSION}"
      git push origin "v${VERSION}"
    else
      echo "[release] Tag v${VERSION} already exists; skipping tag creation."
      echo "[release] Set FORCE_TAG=1 to recreate the tag."
      git push origin "v${VERSION}" || true
    fi
  else
    echo "[release] Tagging v${VERSION}"
    git tag "v${VERSION}"
    git push origin main "v${VERSION}"
  fi
else
  echo "[release] Skipping tag push (set PUSH_TAG=1 to publish apt/dnf)"
fi

if [[ -n "$AUR_DIR" ]]; then
  echo "[release] Publishing to AUR"
  VERSION="$VERSION" AUR_DIR="$AUR_DIR" PUSH_AUR="$PUSH_AUR" \
    WAIT_SECONDS="$AUR_WAIT_SECONDS" WAIT_INTERVAL="$AUR_WAIT_INTERVAL" \
    bun run release:aur
else
  echo "[release] AUR_DIR not set; skipping AUR publish"
fi

cat <<'EOF2'
[release] Done.
- If you skipped tag push, run: git tag v<VERSION> && git push origin main v<VERSION>
- If you skipped AUR push, run: VERSION=<VERSION> AUR_DIR=../manverse-bin PUSH_AUR=1 bun run release:aur
EOF2
