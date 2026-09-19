import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { resolve } from "node:path";

const rootDir = resolve(import.meta.dir, "..");
const desktopDir = resolve(rootDir, "desktop");
const appDir = resolve(rootDir, "app");

const bunPath = Bun.which("bun") ?? "bun";
const isWin = process.platform === "win32";
const electronBuilderName = isWin ? "electron-builder.cmd" : "electron-builder";
const electronBuilderCandidates = [
  Bun.which("electron-builder"),
  resolve(rootDir, "node_modules", ".bin", electronBuilderName),
  resolve(desktopDir, "node_modules", ".bin", electronBuilderName),
].filter((candidate): candidate is string => Boolean(candidate));
const electronBuilderBin = electronBuilderCandidates.find((candidate) =>
  existsSync(candidate),
);
if (!electronBuilderBin) {
  throw new Error(
    "electron-builder not found. Run 'bun install' in the repo root.",
  );
}

const run = (cmd: string, args: string[], cwd?: string) =>
  new Promise<void>((resolvePromise, rejectPromise) => {
    const child = spawn(cmd, args, {
      cwd,
      stdio: "inherit",
      env: process.env,
    });
    child.on("exit", (code) => {
      if (code === 0) {
        resolvePromise();
      } else {
        rejectPromise(new Error(`Command failed (${code}): ${cmd} ${args.join(" ")}`));
      }
    });
    child.on("error", rejectPromise);
  });

const main = async () => {
  await run(bunPath, ["--cwd", appDir, "build"]);
  await run(bunPath, [resolve(rootDir, "scripts/prepare-runtime.ts")]);
  await run(bunPath, [resolve(rootDir, "scripts/bundle-bun.ts")]);

  const ebArgs = ["--config", "electron-builder.json"];

  // electron-builder downloads winCodeSign on Windows and extracts it with
  // symbolic links, which requires an elevated shell or Developer Mode. Skip
  // the rcedit/sign step on local Windows builds unless a signing identity is
  // actually configured, so `bun run build:desktop` works without elevation.
  const hasSigningIdentity =
    process.env.CSC_LINK || process.env.WIN_CSC_LINK || process.env.CSC_KEY_PASSWORD;
  if (process.platform === "win32" && !hasSigningIdentity) {
    ebArgs.push("--config.win.signAndEditExecutable=false");
  }

  const isLinux = process.platform === "linux";
  const isCi = process.env.CI === "true" || process.env.CI === "1";
  const skipRpmFlag = process.env.SKIP_RPM;
  const skipRpm =
    skipRpmFlag === "1" ||
    skipRpmFlag === "true" ||
    skipRpmFlag === "yes";
  const defaultTargets =
    isLinux && !isCi && skipRpmFlag === undefined ? "AppImage deb" : "";
  const targets =
    process.env.ELECTRON_BUILDER_TARGETS?.trim() ||
    (skipRpm || defaultTargets ? "AppImage deb" : "");

  if (isLinux && targets) {
    ebArgs.push("--linux", ...targets.split(/\s+/));
  }

  await run(electronBuilderBin, ebArgs, desktopDir);
};

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
