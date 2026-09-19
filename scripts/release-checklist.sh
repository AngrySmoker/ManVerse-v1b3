#!/usr/bin/env bash
set -euo pipefail

VERSION=${VERSION:-}
APPIMAGE=${APPIMAGE:-}
SETUP_EXE=${SETUP_EXE:-}
PUSH_TAG=${PUSH_TAG:-0}
SKIP_BUILD=${SKIP_BUILD:-0}
SKIP_WINDOWS=${SKIP_WINDOWS:-0}
REQUIRE_WINDOWS=${REQUIRE_WINDOWS:-0}
SKIP_RPM=${SKIP_RPM:-0}
RELEASE_ALL=${RELEASE_ALL:-0}
ROOT_DIR=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)

if [[ -z "$VERSION" ]]; then
  echo "VERSION is required. Example: VERSION=1.2.3 ./scripts/release-checklist.sh"
  exit 1
fi

ensure_fpm_runtime() {
  if [[ "$(uname -s)" != "Linux" ]]; then
    return 0
  fi

  if command -v ldconfig >/dev/null 2>&1; then
    if ldconfig -p 2>/dev/null | rg -q "libcrypt\\.so\\.1"; then
      return 0
    fi
  fi

  for candidate in /usr/lib/libcrypt.so.1 /lib/libcrypt.so.1 /usr/lib64/libcrypt.so.1; do
    if [[ -e "$candidate" ]]; then
      return 0
    fi
  done

  cat <<'MSG'
[release] Missing libcrypt.so.1 (required by fpm for deb/rpm packaging).
Install it and re-run:
  - Arch:   sudo pacman -S libxcrypt-compat
  - Ubuntu: sudo apt install libcrypt1
  - Fedora: sudo dnf install libxcrypt-compat
MSG
  exit 1
}

ensure_rpmbuild() {
  if [[ "$(uname -s)" != "Linux" ]]; then
    return 0
  fi

  if command -v rpmbuild >/dev/null 2>&1; then
    return 0
  fi

  cat <<'MSG'
[release] Missing rpmbuild (required to produce .rpm packages).
Install it and re-run:
  - Arch:   sudo pacman -S rpm-tools
  - Ubuntu: sudo apt install rpm
  - Fedora: sudo dnf install rpm-build
MSG
  exit 1
}

if [[ "$SKIP_BUILD" != "1" ]]; then
  ensure_fpm_runtime
  if [[ "$SKIP_RPM" != "1" ]]; then
    ensure_rpmbuild
  fi
  echo "[release] Building desktop artifacts"
  if [[ "$SKIP_RPM" == "1" ]]; then
    ELECTRON_BUILDER_TARGETS="AppImage deb" bun run --cwd "$ROOT_DIR/desktop" build
  else
    bun run build:desktop
  fi
fi

if [[ -z "$APPIMAGE" ]]; then
  APPIMAGE="$ROOT_DIR/desktop/dist/ManVerse-${VERSION}.AppImage"
fi

if [[ -z "$SETUP_EXE" ]]; then
  SETUP_EXE="$ROOT_DIR/desktop/dist/ManVerse-Setup.exe"
fi

if [[ ! -f "$APPIMAGE" ]]; then
  echo "Missing AppImage: $APPIMAGE"
  exit 1
fi

if [[ ! -f "$SETUP_EXE" ]]; then
  if [[ "$REQUIRE_WINDOWS" == "1" ]]; then
    echo "Missing setup exe: $SETUP_EXE"
    echo "Set REQUIRE_WINDOWS=0 or SKIP_WINDOWS=1 to skip winget/scoop."
    exit 1
  fi
  echo "[release] Windows installer not found; skipping winget/scoop."
  SKIP_WINDOWS=1
fi

echo "[release] Bumping packaging manifests"

SKIP_FLAGS=()
if [[ "$SKIP_WINDOWS" == "1" ]]; then
  SKIP_FLAGS+=(--skip-winget --skip-scoop)
fi

bun run bump:packaging -- \
  --version "$VERSION" \
  --appimage "$APPIMAGE" \
  --setup "$SETUP_EXE" \
  "${SKIP_FLAGS[@]}"

echo "[release] Packaging manifests updated."

echo "[release] Next steps:"
cat <<'STEPS'
- Commit packaging updates and tag the release:
  git add packaging docs README.md package.json
  git commit -m "chore(release): v<version> packaging"
  git tag v<version>
  git push origin v<version>

- The publish-repos workflow will build and publish apt/dnf repos to GitHub Pages.
- Update AUR with the contents of packaging/aur.
- Submit updated winget manifests and scoop bucket file.
STEPS

if [[ "$PUSH_TAG" == "1" && "$RELEASE_ALL" != "1" ]]; then
  echo "[release] Pushing tag v${VERSION}"
  git tag "v${VERSION}"
  git push origin "v${VERSION}"
fi
