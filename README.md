# ManVerse

Local-first manga/manhwa reader with AniList sync and provider scraping. ManVerse runs on your machine, stores your library locally, and lets you read and track progress without a hosted backend.

[![Release](https://img.shields.io/github/v/release/ahm4dd/ManVerse?sort=semver)](https://github.com/ahm4dd/ManVerse/releases)
[![License](https://img.shields.io/badge/license-Apache--2.0-blue)](LICENSE)

## Demo

Add screenshots and a short demo video here.

- **Screenshots:** drop files into a folder like `docs/assets/` and link them here.
- **Video:** link a short demo (YouTube, MP4, or GIF).

## Why ManVerse

- **Local-first library** with history and progress stored on your machine.
- **AniList sync** to keep your profile up to date.
- **Provider search + reading** with manual mapping when titles differ.
- **Offline downloads** for chapters.
- **Desktop notifications** for new releases (optional).
- **In-app updates** for the desktop app.

## Installation

### Windows (desktop)

- Download the latest `ManVerse-Setup.exe` from Releases.
- Run the installer and launch ManVerse.

### Linux (desktop, recommended)

Use the one-line installer after the GitHub Pages repo is published:

```bash
curl -fsSL https://ahm4dd.github.io/ManVerse/install.sh | sudo bash
```

Manual repo setup (apt):

```bash
sudo install -d -m 0755 /usr/share/keyrings
curl -fsSL https://ahm4dd.github.io/ManVerse/public.key | sudo gpg --dearmor -o /usr/share/keyrings/manverse.gpg

echo "deb [arch=amd64 signed-by=/usr/share/keyrings/manverse.gpg] https://ahm4dd.github.io/ManVerse/deb stable main" | \
  sudo tee /etc/apt/sources.list.d/manverse.list > /dev/null

sudo apt update
sudo apt install manverse
```

Manual repo setup (dnf):

```bash
sudo tee /etc/yum.repos.d/manverse.repo > /dev/null <<'REPO'
[manverse]
name=ManVerse
baseurl=https://ahm4dd.github.io/ManVerse/rpm/
enabled=1
gpgcheck=1
gpgkey=https://ahm4dd.github.io/ManVerse/public.key
REPO

sudo dnf install manverse
```

### Arch/Manjaro (AUR)

```bash
yay -S manverse-bin
```

If AppImage fails with FUSE errors:

```bash
sudo pacman -S fuse2
```

### AppImage (manual)

Download `ManVerse-<version>.AppImage` from Releases and run it directly.

## Updates

- **Desktop app:** checks automatically and can update in-app.
- **apt/dnf:** update via your package manager.
- **AUR:** update via your AUR helper.

If the in-app updater does not find updates, verify the release assets include `latest-linux.yml`.

## AniList setup

Create your own AniList app:

1) Open https://anilist.co/settings/developer  
2) Create a new app  
3) Set the redirect URL:

```
http://localhost:3001/api/auth/anilist/callback
```

4) Paste Client ID/Secret in **Settings → AniList setup**

If you enable LAN hosting, update the redirect URL to:

```
http://<your-lan-host>:3001/api/auth/anilist/callback
```

Only one redirect URL can be active at a time.

## Self-hosting and LAN

ManVerse runs locally by default. For LAN access or production setups:

- ![Self hosting quick start](docs/self-hosting-quick-start.md)
- ![Self hosting production](docs/self-hosting-production.md)
- ![Self hosting troubleshooting](docs/self-hosting-troubleshooting.md)
- ![configuration](docs/configuration.md)
- ![Self hosting guide](Self-hosting-guide.md)

## How it works

- **Frontend:** React + Vite (`app/`)
- **API:** Bun + Hono (`api/`)
- **Scrapers + shared libs:** `packages/*`
- **Desktop app:** Electron wrapper (`desktop/`)

No hosted backend required.

## Development

Prereqs: Bun 1.3+

```bash
bun install
bun run dev
```

Separate terminals:

```bash
bun run dev:api
bun run dev:app
```

Desktop dev:

```bash
bun run dev:desktop
```

Build desktop locally:

```bash
bun run build:desktop
```

## Data storage

Database:
- Linux: `~/.config/manverse/data.db`
- Windows: `%APPDATA%/manverse/data.db`

Downloads:
- Linux: `~/.config/manverse/downloads`
- Windows: `%APPDATA%/manverse/downloads`

## Troubleshooting

- **AniList login fails:** verify Client ID/Secret and redirect URL.
- **Port already in use:** change `PORT` in `api/.env`.
- **CORS errors:** set `CORS_ORIGIN` to your frontend URL.
- **Provider issues:** try another provider or re-map the series.

## License

Apache-2.0. See `LICENSE`.
