// Safety copy of the app's data. The web part keeps everything in localStorage, which iPhone may clear inside an
// app, so every change is also written to a file in the app's own storage, and put back at start when needed.
// A counter is saved in both places: the higher one is the newer copy.
export const PREFIX = "gymtracker.";
export const SEQ = "gymtracker.nativeSeq";
const DELAY = 250; // ms: typing saves on every key, so several changes go into one write

const keysOf = (storage) => Array.from({ length: storage.length }, (_, i) => storage.key(i)).filter((k) => k.startsWith(PREFIX));
const seqOf = (storage) => Number(storage.getItem(SEQ)) || 0;

export function parseCopy(text) {
  try {
    const c = JSON.parse(text);
    return c?.format === 1 && Number.isInteger(c.seq) && c.items && typeof c.items === "object" ? c : null;
  } catch {
    return null;
  }
}

// disk: { loadData() -> { main, previous } (text or null), saveData({ text, before }) }
// Returns { from: "page" | "phone" | "new", before }. Throws when the file cannot be read and the page has nothing:
// starting empty then would hide a history that is still there.
export async function restore(storage, disk) {
  const empty = !keysOf(storage).some((k) => k !== SEQ);
  let got;
  try {
    got = await disk.loadData();
  } catch (e) {
    if (empty) throw e;
    return { from: "page", before: "" };
  }
  const main = parseCopy(got.main);
  const copy = main ?? parseCopy(got.previous);
  const broken = got.main != null && !main;
  if (!copy && empty && (got.main != null || got.previous != null)) throw new Error("saved data is damaged");
  const before = broken ? "rescue" : main ? "previous" : ""; // what to do with the old file at the first write
  if (!copy || (!empty && seqOf(storage) >= copy.seq)) return { from: empty ? "new" : "page", before };
  for (const k of keysOf(storage)) storage.removeItem(k);
  for (const [k, v] of Object.entries(copy.items)) storage.setItem(k, v);
  storage.setItem(SEQ, String(copy.seq));
  return { from: "phone", before };
}

// Starts copying. proto: the object whose setItem/removeItem/clear the app calls (Storage.prototype in the app).
// onSave(key, oldText, newText) runs after each change.
export function watch(storage, disk, { proto, before = "", onSave, onError = () => {}, delay = DELAY }) {
  const raw = { set: proto.setItem, remove: proto.removeItem, clear: proto.clear };
  let timer = 0;
  let writing = null;
  let dirty = false;

  async function write() {
    clearTimeout(timer);
    timer = 0;
    if (writing) return writing;
    writing = (async () => {
      while (dirty) {
        dirty = false;
        try {
          const seq = seqOf(storage) + 1;
          raw.set.call(storage, SEQ, String(seq));
          const items = Object.fromEntries(keysOf(storage).filter((k) => k !== SEQ).map((k) => [k, storage.getItem(k)]));
          await disk.saveData({ text: JSON.stringify({ format: 1, seq, items }), before });
          before = "";
        } catch (e) {
          onError(e);
          break; // the next change tries again
        }
      }
    })().finally(() => (writing = null));
    return writing;
  }
  const touch = () => {
    dirty = true;
    timer ||= setTimeout(write, delay);
  };
  proto.setItem = function (k, v) {
    const mine = this === storage && String(k).startsWith(PREFIX);
    const old = mine ? storage.getItem(k) : null;
    raw.set.call(this, k, v); // throws when full, like before
    if (!mine) return;
    touch();
    onSave?.(k, old, String(v));
  };
  proto.removeItem = function (k) {
    raw.remove.call(this, k);
    if (this === storage && String(k).startsWith(PREFIX)) touch();
  };
  proto.clear = function () {
    raw.clear.call(this);
    if (this === storage) touch();
  };
  touch(); // once at start, so the file exists even if nothing changes
  return { flush: () => (dirty || writing ? write() : Promise.resolve()) };
}
