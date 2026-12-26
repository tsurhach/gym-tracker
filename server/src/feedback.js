// Feedback from the app's feedback page. One Durable Object holds every answer; the owner reads them on a private page
// whose address contains the Worker secret FEEDBACK_KEY. The questions and wording come from the app's own files.
import { AREAS, CHOICES, cleanAnswers, isComplete } from "../../js/feedbackform.js";
import en from "../../js/i18n/en/feedback.js";

export const MAX_BODY = 64 * 1024;
export const MAX_ANSWERS = 3000; // a full box refuses new people; it never drops an answer it already has
const ID_RE = /^[A-Za-z0-9_-]{22}$/;
const PRE = "a:";

// Body text -> { id, answers, version, lang } or null.
export function parseFeedback(text) {
  let b;
  try {
    b = JSON.parse(text);
  } catch {
    return null;
  }
  if (b === null || typeof b !== "object" || Array.isArray(b) || !ID_RE.test(b.id ?? "")) return null;
  const answers = cleanAnswers(b.answers);
  if (!isComplete(answers)) return null;
  return { id: b.id, answers, version: /^[0-9a-f]{12}$/.test(b.version ?? "") ? b.version : null, lang: b.lang === "he" ? "he" : "en" };
}

// storage: { get, put, list }. opts.now() for tests.
export class FeedbackCore {
  constructor(storage, opts = {}) {
    this.s = storage;
    this.now = opts.now ?? Date.now;
  }
  // The same phone sending again replaces its own answer.
  async add({ id, ...rec }) {
    const old = await this.s.get(PRE + id);
    if (!old) {
      const n = (await this.s.get("count")) ?? 0;
      if (n >= MAX_ANSWERS) return { status: 507, body: { error: "full" } };
      await this.s.put("count", n + 1);
    }
    await this.s.put(PRE + id, { ...rec, at: this.now() });
    return { status: 200, body: { ok: true } };
  }
  async all() {
    return [...(await this.s.list({ prefix: PRE })).values()].sort((a, b) => b.at - a.at);
  }
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const when = (ms) => new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jerusalem" }).format(ms);

// The owner's page. Everything people typed is escaped.
export function pageHtml(list) {
  const row = (k, v) => `<dt>${esc(en[`fb.${k}`])}</dt><dd dir="auto">${esc(v)}</dd>`;
  const card = ({ answers: a, at, version, lang }) => `<article><h2>${esc(a.overall)}/5 · <bdi>${esc(a.name ?? "No name")}</bdi></h2>
    <p class="m">${esc(when(at))} · ${lang === "he" ? "Hebrew" : "English"} · app version ${esc(version ?? "unknown")}</p><dl>
    ${["wish", "weekly"].map((k) => (a[k] ? row(k, a[k]) : "")).join("")}
    ${AREAS.filter((k) => a.areas?.[k])
      .map((k) => {
        const x = a.areas[k];
        return `<dt>${esc(en[`fb.area.${k}`])}</dt><dd dir="auto">${esc([x.status && en[`fb.status.${x.status}`], x.ease && `ease ${x.ease}/5`, x.note].filter(Boolean).join(" · "))}</dd>`;
      })
      .join("")}
    ${["keep", "badges", "social", "phone"].map((k) => (a[k] ? row(k, en[`fb.${k}.${a[k]}`]) : "")).join("")}
    ${a.ios ? row("ios", a.ios) : ""}
    ${["home", "workouts"].map((k) => (a[k] ? row(k, en[`fb.${k}.${a[k]}`]) : "")).join("")}
    ${a.tried ? row("tried", a.tried.map((k) => en[`fb.tried.${k}`]).join(", ")) : ""}</dl></article>`;
  const avg = list.length ? (list.reduce((n, r) => n + Number(r.answers.overall), 0) / list.length).toFixed(1) : null;
  const keep = CHOICES.keep.map((v) => `${en[`fb.keep.${v}`]} ${list.filter((r) => r.answers.keep === v).length}`).join(", ");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Workout Tracker feedback</title>
<style>:root{color-scheme:light dark}body{font:16px/1.45 system-ui,sans-serif;max-width:640px;margin:0 auto;padding:20px 16px}article{border:1px solid #8886;border-radius:14px;padding:4px 16px;margin:14px 0}h2{font-size:20px;margin:12px 0 0}.m{opacity:.7;font-size:14px;margin:2px 0}dt{font-size:13px;opacity:.7;margin-top:10px}dd{margin:0;white-space:pre-wrap;overflow-wrap:anywhere}</style></head><body>
<h1>Workout Tracker feedback</h1><p>${list.length ? `${list.length} ${list.length === 1 ? "answer" : "answers"} · average ${avg} of 5 · would keep using it: ${keep}` : "No answers yet."}</p>${list.map(card).join("")}</body></html>`;
}

const json = (status, body, cors) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...cors } });
const box = (env) => env.FEEDBACK.get(env.FEEDBACK.idFromName("all"));
const limited = async (req, env) => !!env.RL && !(await env.RL.limit({ key: req.headers.get("cf-connecting-ip") ?? "x" })).success;
const digest = async (s) => new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s))).join();

// POST /feedback (text/plain JSON, no preflight).
export async function feedbackRoute(req, env, cors) {
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BODY) return json(413, { error: "too big" }, cors);
  if (await limited(req, env)) return json(429, { error: "slow down" }, cors);
  const text = await req.text();
  if (new TextEncoder().encode(text).length > MAX_BODY) return json(413, { error: "too big" }, cors);
  const rec = parseFeedback(text);
  if (!rec) return json(400, { error: "bad request" }, cors);
  const r = await box(env).add(rec);
  return json(r.status, r.body, cors);
}

// GET /feedback/<FEEDBACK_KEY>. A wrong key, or no key set up, looks like a page that does not exist.
export async function feedbackPage(req, env, path) {
  const headers = { "x-robots-tag": "noindex", "cache-control": "no-store", "referrer-policy": "no-referrer" };
  const gone = () => new Response("Not found", { status: 404, headers });
  if (await limited(req, env)) return new Response("Slow down", { status: 429, headers });
  const key = path.slice("/feedback/".length);
  if (!env.FEEDBACK_KEY || env.FEEDBACK_KEY.length < 22 || (await digest(key)) !== (await digest(env.FEEDBACK_KEY))) return gone();
  return new Response(pageHtml(await box(env).all()), {
    headers: { ...headers, "content-type": "text/html; charset=utf-8", "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'" },
  });
}
