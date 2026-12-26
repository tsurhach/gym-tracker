// "Save a file" inside the app. A web page downloads through a link, which does nothing in an app, so the same tap
// writes the file to a temporary place and opens the iPhone share window (Save to Files, Mail, ...).
import { files, share } from "./bridge.js";
import { w } from "./words.js";
import { showBanner } from "../js/ui.js";

const CHUNK = 3 * 256 * 1024; // a multiple of 3, so the base64 pieces join without padding

export function base64(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

export async function saveFile(name, blob) {
  const at = { path: `export/${name}`, directory: "CACHE" };
  for (let i = 0; i === 0 || i < blob.size; i += CHUNK) {
    const data = base64(new Uint8Array(await blob.slice(i, i + CHUNK).arrayBuffer()));
    if (i) await files.appendFile({ ...at, data });
    else await files.writeFile({ ...at, data, recursive: true });
  }
  const { uri } = await files.getUri(at);
  await share.share({ files: [uri] });
}

export function armDownloads(doc = document) {
  doc.addEventListener(
    "click",
    (e) => {
      const a = e.target.closest?.("a[download]");
      if (!a?.href.startsWith("blob:")) return;
      e.preventDefault();
      fetch(a.href)
        .then((r) => r.blob())
        .then((b) => saveFile(a.download, b))
        .catch((err) => showBanner(w(/cancel/i.test(err?.message) ? "notSaved" : "fileFail"), { sticky: true }));
    },
    true,
  );
}
