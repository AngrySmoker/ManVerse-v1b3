#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
DIST_DIR=${DIST_DIR:-"$ROOT_DIR/desktop/dist"}
OUT_DIR=${OUT_DIR:-"$ROOT_DIR/repo"}
BASE_URL=${REPO_BASE_URL:-"https://ahm4dd.github.io/ManVerse"}
DEB_REPO="$OUT_DIR/deb"
RPM_REPO="$OUT_DIR/rpm"

mkdir -p "$DEB_REPO/pool/main" "$DEB_REPO/dists/stable/main/binary-amd64" "$RPM_REPO"

shopt -s nullglob

log() {
  printf '[publish] %s\n' "$1"
}

gpg_cmd() {
  if [[ -n "${GPG_PASSPHRASE:-}" ]]; then
    gpg --batch --yes --pinentry-mode loopback --passphrase "$GPG_PASSPHRASE" "$@"
  else
    gpg --batch --yes "$@"
  fi
}

sign_release() {
  local release_file=$1
  local release_dir=$2

  gpg_cmd --local-user "$GPG_KEY_ID" --detach-sign --armor \
    -o "$release_dir/Release.gpg" "$release_file"
  gpg_cmd --local-user "$GPG_KEY_ID" --clearsign \
    -o "$release_dir/InRelease" "$release_file"
}

sign_repomd() {
  local repomd=$1

  gpg_cmd --local-user "$GPG_KEY_ID" --detach-sign --armor \
    -o "${repomd}.asc" "$repomd"
}

export_public_key() {
  gpg_cmd --armor --export "$GPG_KEY_ID" > "$OUT_DIR/public.key"
}

deb_files=("$DIST_DIR"/*.deb)
rpm_files=("$DIST_DIR"/*.rpm)

if [[ ${#deb_files[@]} -gt 0 || ${#rpm_files[@]} -gt 0 ]]; then
  if [[ -z "${GPG_KEY_ID:-}" ]]; then
    log "GPG_KEY_ID is required for signing. Set the environment variable."
    exit 1
  fi
fi

if [[ ${#deb_files[@]} -gt 0 ]]; then
  log "Publishing deb packages."
  cp -f "${deb_files[@]}" "$DEB_REPO/pool/main/"
  dpkg-scanpackages --arch amd64 "$DEB_REPO/pool/main" /dev/null \
    > "$DEB_REPO/dists/stable/main/binary-amd64/Packages"
  gzip -9 -c "$DEB_REPO/dists/stable/main/binary-amd64/Packages" \
    > "$DEB_REPO/dists/stable/main/binary-amd64/Packages.gz"

  release_tmp=$(mktemp)
  apt-ftparchive release "$DEB_REPO/dists/stable" > "$release_tmp"
  {
    echo "Origin: ManVerse"
    echo "Label: ManVerse"
    echo "Suite: stable"
    echo "Codename: stable"
    echo "Architectures: amd64"
    echo "Components: main"
    echo "Description: ManVerse apt repository"
    grep -vE '^(Origin|Label|Suite|Codename|Architectures|Components|Description):' "$release_tmp"
  } > "$DEB_REPO/dists/stable/Release"
  rm -f "$release_tmp"
  sign_release "$DEB_REPO/dists/stable/Release" "$DEB_REPO/dists/stable"
else
  log "No deb packages found in $DIST_DIR."
fi

if [[ ${#rpm_files[@]} -gt 0 ]]; then
  log "Publishing rpm packages."
  cp -f "${rpm_files[@]}" "$RPM_REPO/"
  createrepo_c --update "$RPM_REPO"
  sign_repomd "$RPM_REPO/repodata/repomd.xml"
else
  log "No rpm packages found in $DIST_DIR."
fi

export_public_key

if [[ -f "$ROOT_DIR/packaging/install/install.sh" ]]; then
  cp "$ROOT_DIR/packaging/install/install.sh" "$OUT_DIR/install.sh"
  chmod +x "$OUT_DIR/install.sh"
fi

cat > "$OUT_DIR/manverse.repo" <<EOF
[manverse]
name=ManVerse
baseurl=${BASE_URL}/rpm
enabled=1
gpgcheck=1
gpgkey=${BASE_URL}/public.key
metadata_expire=1h
EOF

log "Repo output: $OUT_DIR"
