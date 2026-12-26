// Phone app version of js/passkey.js: Face ID sign-in through iPhone's own window (GymPhone.swift). A page inside
// an app is not allowed to do it. Same site name, so a passkey made on the website works here.
// NOT PROVEN: needs an Apple developer account and the link file on the website (README.md, switch day).
import { phone } from "../native/bridge.js";
import { b64u, prfSalt, unb64u } from "./synccrypto.js";
import { usePrf } from "./passkey.web.js";
export { iosVersion, prfAllowed, usePrf } from "./passkey.web.js";

export const supported = () => true;
const SITE = "tsurhach.github.io";
const utf8 = (s) => b64u(new TextEncoder().encode(s));
const bytes = (s) => (s ? unb64u(s) : null);

// iPhone hands over the raw WebAuthn answer; the server wants the public key as SPKI. Reads the P-256 key out of it.
const SPKI = [0x30, 0x59, 0x30, 0x13, 0x06, 0x07, 0x2a, 0x86, 0x48, 0xce, 0x3d, 0x02, 0x01, 0x06, 0x08, 0x2a, 0x86, 0x48, 0xce, 0x3d, 0x03, 0x01, 0x07, 0x03, 0x42, 0x00, 0x04];
export function publicKeyFrom(attestation) {
  const bad = () => new Error("passkey: unexpected answer from iPhone");
  const name = [0x68, ...new TextEncoder().encode("authData")]; // CBOR text(8) "authData"
  let i = -1;
  for (let k = 0; k + name.length < attestation.length && i < 0; k++) if (name.every((b, j) => attestation[k + j] === b)) i = k + name.length;
  if (i < 0) throw bad();
  const head = { 0x58: 2, 0x59: 3 }[attestation[i]]; // CBOR bytes with a 1- or 2-byte length
  if (!head) throw bad();
  const auth = attestation.subarray(i + head);
  if (!(auth[32] & 0x40)) throw bad(); // no key in it
  const key = auth.subarray(55 + ((auth[53] << 8) | auth[54]));
  // COSE key, in its one canonical order: {1: 2, 3: -7, -1: 1, -2: x, -3: y}
  const is = (at, want) => want.every((b, j) => key[at + j] === b);
  if (!is(0, [0xa5, 1, 2, 3, 0x26, 0x20, 1, 0x21, 0x58, 0x20]) || !is(42, [0x22, 0x58, 0x20]) || key.length < 77) throw bad();
  return Uint8Array.from([...SPKI, ...key.subarray(10, 42), ...key.subarray(45, 77)]);
}

// A closed Face ID window is not an error: the web app stays silent on this name.
async function ask(call) {
  try {
    return await call();
  } catch (e) {
    if (e?.code === "CANCELED") throw Object.assign(new Error("canceled"), { name: "NotAllowedError" });
    throw e;
  }
}
const salt = async () => (usePrf() ? b64u(await prfSalt()) : null);

export async function register({ challenge, accountId }) {
  const r = await ask(async () => phone.passkeyRegister({ site: SITE, challenge: utf8(challenge), userId: accountId, name: "Gym Tracker", salt: await salt() }));
  return {
    credentialId: r.credentialId,
    publicKey: b64u(publicKeyFrom(unb64u(r.attestation))),
    alg: -7,
    clientDataJSON: r.clientDataJSON,
    prf: bytes(r.prf),
  };
}

export async function assert({ challenge, credentialId }) {
  const r = await ask(async () => phone.passkeyAssert({ site: SITE, challenge: utf8(challenge), credentialId: credentialId ?? null, salt: await salt() }));
  return { ...r, userHandle: r.userHandle || null, prf: bytes(r.prf) };
}
