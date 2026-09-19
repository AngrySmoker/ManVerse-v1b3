#!/usr/bin/env bash
set -euo pipefail

BASE_URL=${BASE_URL:-"https://ahm4dd.github.io/ManVerse"}

if [[ $EUID -ne 0 ]]; then
  echo "Run as root (use sudo)."
  exit 1
fi

if command -v apt-get >/dev/null 2>&1; then
  apt-get update
  apt-get install -y ca-certificates gnupg
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL "${BASE_URL}/public.key" | gpg --dearmor -o /etc/apt/keyrings/manverse.gpg
  echo "deb [arch=amd64 signed-by=/etc/apt/keyrings/manverse.gpg] ${BASE_URL}/deb stable main" \
    > /etc/apt/sources.list.d/manverse.list
  apt-get update
  apt-get install -y manverse
  exit 0
fi

if command -v dnf >/dev/null 2>&1; then
  dnf install -y dnf-plugins-core ca-certificates
  dnf config-manager --add-repo "${BASE_URL}/manverse.repo"
  dnf install -y manverse
  exit 0
fi

if command -v pacman >/dev/null 2>&1; then
  cat <<'MSG'
Arch-based systems should install via AUR:
  yay -S manverse-bin
MSG
  exit 0
fi

echo "Unsupported distro. See https://github.com/ahm4dd/ManVerse for manual install."
