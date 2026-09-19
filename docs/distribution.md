# Desktop distribution (maintainers)

This document explains how the desktop packages are published for Linux and how
we keep the install experience simple for users.

## Linux repos (apt and dnf)

We publish signed apt and dnf repositories to GitHub Pages.

Repo layout on GitHub Pages:
- https://ahm4dd.github.io/ManVerse/deb
- https://ahm4dd.github.io/ManVerse/rpm

### Required secrets

Add these GitHub Actions secrets in this repo:
- `MANVERSE_GPG_PRIVATE_KEY`: ASCII-armored private key for repo signing
- `MANVERSE_GPG_KEY_ID`: key fingerprint or long key id used to sign
- `MANVERSE_GPG_PASSPHRASE`: passphrase (optional)

### Generate a signing key

```bash
gpg --quick-gen-key "ManVerse Repo (packages)" default default 0

gpg --armor --export > public.key

gpg --armor --export-secret-keys > private.key
```

- Upload `public.key` to the repo output (the publish script does this).
- Store `private.key` in `MANVERSE_GPG_PRIVATE_KEY`.

### Publish workflow

The workflow `.github/workflows/publish-repos.yml` builds Linux packages and
runs `scripts/publish-linux-repos.sh` to generate repo metadata. It publishes
all files to the `gh-pages` branch.

You must enable GitHub Pages for this repo:
- Source: `gh-pages` branch, root folder

### Local build prerequisite (deb/rpm)

Electron-builder uses `fpm` for deb/rpm builds. On some distros you must
install a libcrypt compatibility package so `fpm` can run:

- Arch: `sudo pacman -S libxcrypt-compat`
- Ubuntu/Debian: `sudo apt install libcrypt1`
- Fedora: `sudo dnf install libxcrypt-compat`

`rpmbuild` is also required to produce `.rpm` files:

- Arch: `sudo pacman -S rpm-tools`
- Ubuntu/Debian: `sudo apt install rpm`
- Fedora: `sudo dnf install rpm-build`

## AUR

We publish a binary package as `manverse-bin`.

The AUR template lives in `packaging/aur`. Update the version and checksums,
then push it to AUR.

You can update manifests with the helper script:

```bash
bun scripts/bump-packaging.ts \\
  --version 1.1.1 \\
  --appimage ./desktop/dist/ManVerse-1.1.1.AppImage \\
  --setup ./desktop/dist/ManVerse-Setup.exe
```

The script replaces placeholder values in AUR, winget, and scoop templates.

## Release checklist

Use the checklist script to build artifacts and bump packaging manifests:

```bash
VERSION=1.1.1 bun run release:checklist
```

If you are running the checklist on Linux and do not have the Windows installer,
set `SKIP_WINDOWS=1` (or `REQUIRE_WINDOWS=1` to enforce it).

If your local machine cannot build RPMs, set `SKIP_RPM=1` to build only
AppImage + deb locally. The GitHub workflow will still build RPMs on tag push.

## AUR release helper

To avoid placeholder uploads, use the helper which downloads the release
AppImage from GitHub, updates checksums, and optionally pushes to AUR:

```bash
VERSION=1.1.1 AUR_DIR=../manverse-bin bun run release:aur
```

To push automatically:

```bash
VERSION=1.1.1 AUR_DIR=../manverse-bin PUSH_AUR=1 bun run release:aur
```

## One-command release

```bash
VERSION=1.1.1 AUR_DIR=../manverse-bin PUSH_AUR=1 PUSH_TAG=1 bun run release:all
```

Set `SKIP_WINDOWS=1` on Linux to skip winget/scoop updates.

## Winget

Templates are in `packaging/winget`. Replace placeholders with the current
version and SHA256 of the Windows installer, then submit to:
https://github.com/microsoft/winget-pkgs

## Scoop

A template manifest lives in `packaging/scoop`. Replace placeholders and push
it to the scoop bucket repo.
