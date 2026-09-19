# Desktop installation

This page covers recommended installers and system dependencies for Linux and WSL.

## Windows

Recommended (one command):

```powershell
winget install --id Ahm4dd.ManVerse
```

Alternative (Scoop):

```powershell
scoop bucket add manverse https://github.com/ahm4dd/scoop-manverse
scoop install manverse
```

Manual:
- Download the `ManVerse-Setup.exe` installer from Releases.
- Run the installer and launch ManVerse.

Auto updates are handled in app on Windows.

## Linux

Packages are currently x86_64 only.

### Debian/Ubuntu (apt repo)

One-line install (after the GitHub Pages repo is published):

```bash
curl -fsSL https://ahm4dd.github.io/ManVerse/install.sh | sudo bash
```

Manual repo setup:

```bash
sudo install -d -m 0755 /usr/share/keyrings
curl -fsSL https://ahm4dd.github.io/ManVerse/public.key | sudo gpg --dearmor -o /usr/share/keyrings/manverse.gpg

echo "deb [arch=amd64 signed-by=/usr/share/keyrings/manverse.gpg] https://ahm4dd.github.io/ManVerse/deb stable main" | \
  sudo tee /etc/apt/sources.list.d/manverse.list > /dev/null

sudo apt update
sudo apt install manverse
```

### Fedora/RHEL (dnf repo)

One-line install (after the GitHub Pages repo is published):

```bash
curl -fsSL https://ahm4dd.github.io/ManVerse/install.sh | sudo bash
```

```bash
sudo tee /etc/yum.repos.d/manverse.repo > /dev/null <<'REPO'
[manverse]
name=ManVerse
baseurl=https://ahm4dd.github.io/ManVerse/rpm/
enabled=1
gpgcheck=0
repo_gpgcheck=1
gpgkey=https://ahm4dd.github.io/ManVerse/public.key
REPO

sudo dnf install manverse
```

### Arch/Manjaro (AUR)

```bash
yay -S manverse-bin
```

The AUR package uses the AppImage. If it fails with FUSE errors, install:

```bash
sudo pacman -S fuse2
```

### Manual installers

- **Debian/Ubuntu**: use the `.deb` package (installs dependencies for you).
- **Fedora/RHEL**: use the `.rpm` package (installs dependencies for you).
- **AppImage**: portable, but relies on system libraries (see below).

Install the `.deb` directly:

```bash
sudo apt install ./manverse_*_amd64.deb
```

Install the `.rpm` directly:

```bash
sudo dnf install ./ManVerse-*.rpm
```

If you use the AppImage, install dependencies first:

```bash
# Debian/Ubuntu
sudo apt install \
  libnss3 libglib2.0-0 libnotify4 libatk1.0-0 libatk-bridge2.0-0 \
  libatspi2.0-0 libgtk-3-0 libx11-6 libxcb1 libx11-xcb1 \
  libxcomposite1 libxdamage1 libxrandr2 libxrender1 libxi6 \
  libxtst6 libgbm1 libxkbcommon0 libxss1 libdrm2 libuuid1 \
  libxfixes3 libxext6 libxcb-dri3-0 libxshmfence1
```

AppImage also needs FUSE on some distros:

```bash
sudo apt install libfuse2
```

If FUSE is unavailable (some WSL setups), you can run:

```bash
APPIMAGE_EXTRACT_AND_RUN=1 ./ManVerse.AppImage
```

Ubuntu 24.04+ may use `libasound2t64` instead of `libasound2`:

```bash
sudo apt install libasound2t64
```

Older Ubuntu and Debian releases use:

```bash
sudo apt install libasound2
```

### WSL (Windows Subsystem for Linux)

WSL desktop builds require WSLg (GUI support). If you are on WSL without GUI,
use the web/server setup instead.

Recommended:
- Ubuntu WSL + WSLg
- Install the same Linux dependencies as above

## Updates

- **Windows**: in app updates.
- **apt/dnf**: update via your package manager.
- **AppImage**: in app updates.
