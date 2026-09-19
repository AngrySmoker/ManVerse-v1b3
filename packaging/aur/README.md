# AUR package template

Update `pkgver` and `sha256sums` in `PKGBUILD`, then regenerate `.SRCINFO`.

Package name is `manverse-bin` (binary AppImage).

```bash
makepkg --printsrcinfo > .SRCINFO
```

Publish the contents of this folder to the AUR Git repo.
