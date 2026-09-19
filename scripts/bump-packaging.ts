import { readFileSync, writeFileSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import { createHash } from 'node:crypto';

const args = process.argv.slice(2);

const getArg = (name: string): string | undefined => {
  const index = args.indexOf(name);
  if (index === -1) return undefined;
  return args[index + 1];
};

const hasFlag = (name: string): boolean => args.includes(name);

const version = getArg('--version');
if (!version) {
  console.error('Missing --version <x.y.z>.');
  process.exit(1);
}

const pkgrel = getArg('--pkgrel') ?? '1';

const appimagePath = getArg('--appimage');
const appimageSha = getArg('--appimage-sha');
const setupPath = getArg('--setup');
const setupSha = getArg('--setup-sha');
const setupName = getArg('--setup-name');
const appimageName = getArg('--appimage-name');

const skipAur = hasFlag('--skip-aur');
const skipWinget = hasFlag('--skip-winget');
const skipScoop = hasFlag('--skip-scoop');
const needsSetup = !skipWinget || !skipScoop;

const sha256File = (path: string): string => {
  const data = readFileSync(path);
  return createHash('sha256').update(data).digest('hex');
};

const resolveSha = (path: string | undefined, providedSha: string | undefined): string | undefined => {
  if (providedSha) return providedSha;
  if (path) return sha256File(path);
  return undefined;
};

const appimageShaResolved = resolveSha(appimagePath, appimageSha);
const setupShaResolved = needsSetup ? resolveSha(setupPath, setupSha) : undefined;

const setupFileName = setupName ?? (setupPath ? basename(setupPath) : undefined);
const appimageFileName = appimageName ?? (appimagePath ? basename(appimagePath) : `ManVerse-${version}.AppImage`);

const replaceOrThrow = (label: string, text: string, pattern: RegExp, replacement: string): string => {
  if (!pattern.test(text)) {
    throw new Error(`Failed to update ${label}. Pattern not found.`);
  }
  return text.replace(pattern, replacement);
};

const updateAur = () => {
  if (!appimageShaResolved) {
    throw new Error('Missing AppImage sha. Provide --appimage or --appimage-sha, or use --skip-aur.');
  }

  const pkgbuildPath = resolve('packaging/aur/PKGBUILD');
  let pkgbuild = readFileSync(pkgbuildPath, 'utf-8');
  pkgbuild = replaceOrThrow('pkgver', pkgbuild, /^pkgver=.*$/m, `pkgver=${version}`);
  pkgbuild = replaceOrThrow('pkgrel', pkgbuild, /^pkgrel=.*$/m, `pkgrel=${pkgrel}`);
  const shaMatch = pkgbuild.match(/^sha256sums=\(([^)]+)\)$/m);
  if (!shaMatch) {
    throw new Error('Failed to parse AUR sha256sums.');
  }
  const shaList = shaMatch[1]
    .trim()
    .split(/\s+/)
    .map((value) => value.replace(/^'/, '').replace(/'$/, ''));
  if (shaList.length < 3) {
    throw new Error('Expected at least 3 sha256sums in AUR PKGBUILD.');
  }
  shaList[0] = appimageShaResolved;
  pkgbuild = replaceOrThrow(
    'sha256sums',
    pkgbuild,
    /^sha256sums=\(([^)]+)\)$/m,
    `sha256sums=(${shaList.map((value) => `'${value}'`).join(' ')})`
  );
  writeFileSync(pkgbuildPath, pkgbuild);

  const srcinfoPath = resolve('packaging/aur/.SRCINFO');
  let srcinfo = readFileSync(srcinfoPath, 'utf-8');
  srcinfo = replaceOrThrow('pkgver', srcinfo, /^\tpkgver = .*$/m, `\tpkgver = ${version}`);
  srcinfo = replaceOrThrow('pkgrel', srcinfo, /^\tpkgrel = .*$/m, `\tpkgrel = ${pkgrel}`);
  srcinfo = replaceOrThrow(
    'source',
    srcinfo,
    /^\tsource = .*\.AppImage::https:\/\/github\.com\/ahm4dd\/ManVerse\/releases\/download\/v.*\/.*\.AppImage$/m,
    `\tsource = ${appimageFileName}::https://github.com/ahm4dd/ManVerse/releases/download/v${version}/${appimageFileName}`
  );
  srcinfo = replaceOrThrow('sha256sums', srcinfo, /^\tsha256sums = .*$/m, `\tsha256sums = ${appimageShaResolved}`);
  writeFileSync(srcinfoPath, srcinfo);
};

const updateWinget = () => {
  if (!setupShaResolved || !setupFileName) {
    throw new Error('Missing setup sha or setup file name. Provide --setup or --setup-sha and --setup-name, or use --skip-winget.');
  }

  const versionPath = resolve('packaging/winget/ManVerse.yaml');
  let versionYaml = readFileSync(versionPath, 'utf-8');
  versionYaml = replaceOrThrow('PackageVersion', versionYaml, /^PackageVersion: .*$/m, `PackageVersion: ${version}`);
  writeFileSync(versionPath, versionYaml);

  const localePath = resolve('packaging/winget/ManVerse.locale.en-US.yaml');
  let localeYaml = readFileSync(localePath, 'utf-8');
  localeYaml = replaceOrThrow('PackageVersion', localeYaml, /^PackageVersion: .*$/m, `PackageVersion: ${version}`);
  writeFileSync(localePath, localeYaml);

  const installerPath = resolve('packaging/winget/ManVerse.installer.yaml');
  let installerYaml = readFileSync(installerPath, 'utf-8');
  installerYaml = replaceOrThrow('PackageVersion', installerYaml, /^PackageVersion: .*$/m, `PackageVersion: ${version}`);
  installerYaml = replaceOrThrow(
    'InstallerUrl',
    installerYaml,
    /^\s*InstallerUrl: .*$/m,
    `    InstallerUrl: https://github.com/ahm4dd/ManVerse/releases/download/v${version}/${setupFileName}`
  );
  installerYaml = replaceOrThrow('InstallerSha256', installerYaml, /^\s*InstallerSha256: .*$/m, `    InstallerSha256: ${setupShaResolved}`);
  writeFileSync(installerPath, installerYaml);
};

const updateScoop = () => {
  if (!setupShaResolved || !setupFileName) {
    throw new Error('Missing setup sha or setup file name. Provide --setup or --setup-sha and --setup-name, or use --skip-scoop.');
  }

  const scoopPath = resolve('packaging/scoop/manverse.json');
  const scoopRaw = readFileSync(scoopPath, 'utf-8');
  const scoop = JSON.parse(scoopRaw);
  scoop.version = version;
  scoop.architecture['64bit'].url = `https://github.com/ahm4dd/ManVerse/releases/download/v${version}/${setupFileName}`;
  scoop.architecture['64bit'].hash = setupShaResolved;
  writeFileSync(scoopPath, JSON.stringify(scoop, null, 2) + '\n');
};

const tasks: Array<() => void> = [];

if (!skipAur) tasks.push(updateAur);
if (!skipWinget) tasks.push(updateWinget);
if (!skipScoop) tasks.push(updateScoop);

try {
  for (const task of tasks) task();
  console.log('Packaging manifests updated.');
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
