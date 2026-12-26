// Makes www/ (what goes inside the phone app) from the web app one folder up: `npm run build`.
// The web app is only read, never written. Everything the phone app does differently is listed here:
//   1. native/        extra files, added
//   2. replace/       files used instead of the web one (the web one is kept beside it as <name>.web.js)
//   3. PATCHES        single lines changed in the copy; a missing or repeated line stops the build
// `--smoke` adds the self-test page script used on the simulator. Never use it for a real build.
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { computeVersion, precacheList } from "../../tools/stamp-sw.mjs";

export const APP = fileURLToPath(new URL("../", import.meta.url));
export const WEB = join(APP, "..");
export const REPLACED = ["js/push.js", "js/passkey.js", "js/update.js"];

export const PATCHES = ({ online, site, smoke }) => [
  {
    file: "index.html",
    why: "start through native/boot.js, which brings the saved data back before the app reads it",
    find: '<script type="module" src="./js/app.js"></script>',
    put: [
      '<link rel="stylesheet" href="./native/native.css" />',
      '<script src="./native/capacitor.js"></script>',
      '<script type="module" src="./native/boot.js"></script>',
      ...(smoke ? ['<script type="module" src="./native/smoke.js"></script>'] : []),
    ].join("\n    "),
  },
  {
    file: "index.html",
    why: "no web app manifest inside a phone app",
    find: '<link rel="manifest" href="./manifest.webmanifest" />',
    put: "",
  },
  {
    file: "js/share.js",
    why: "invite links must open the website, not the inside of this phone",
    find: "location.origin + location.pathname",
    put: JSON.stringify(site),
  },
  ...(online
    ? []
    : [
        {
          file: "js/sync.js",
          why: "sync and people stay hidden until the switch-day steps are done (README.md)",
          find: "export const SYNC_ENABLED = true;",
          put: "export const SYNC_ENABLED = false;",
        },
      ]),
];

export function patch(text, { file, find, put }) {
  const n = text.split(find).length - 1;
  if (n !== 1) throw new Error(`${file}: expected this line once, found it ${n} times. The web app changed; update PATCHES in phone-app/tools/build.mjs.\n  ${find}`);
  return text.replace(find, () => put);
}

export function build({ out = join(APP, "www"), smoke = false, capacitor = join(APP, "node_modules/@capacitor/core/dist/capacitor.js"), config = JSON.parse(readFileSync(join(APP, "app.config.json"), "utf8")) } = {}) {
  const sw = readFileSync(join(WEB, "sw.js"), "utf8");
  const files = precacheList(sw).filter((f) => f !== "./" && f !== "./manifest.webmanifest");
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  for (const f of files) {
    mkdirSync(dirname(join(out, f)), { recursive: true });
    cpSync(join(WEB, f), join(out, f));
  }
  cpSync(join(WEB, "img/ex"), join(out, "img/ex"), { recursive: true });
  for (const f of REPLACED) {
    cpSync(join(out, f), join(out, f.replace(/\.js$/, ".web.js")));
    cpSync(join(APP, "replace", f), join(out, f));
  }
  cpSync(join(APP, "native"), join(out, "native"), { recursive: true });
  if (!smoke) rmSync(join(out, "native/smoke.js"));
  if (existsSync(capacitor)) cpSync(capacitor, join(out, "native/capacitor.js"));
  else throw new Error("Run `npm ci` in phone-app first.");
  for (const p of PATCHES({ ...config, smoke })) {
    const path = join(out, p.file);
    writeFileSync(path, patch(readFileSync(path, "utf8"), p));
  }
  const { version } = JSON.parse(readFileSync(join(APP, "package.json"), "utf8"));
  const info = { version, web: computeVersion(sw), online: config.online };
  writeFileSync(join(out, "native/info.js"), `// Written by tools/build.mjs.\nexport const INFO = ${JSON.stringify(info)};\n`);
  return { out, info, files };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { out, info, files } = build({ smoke: process.argv.includes("--smoke") });
  console.log(`${relative(process.cwd(), out) || out}: ${files.length} files + drawings, app ${info.version}, web ${info.web}, sync ${info.online ? "on" : "hidden"}`);
}
