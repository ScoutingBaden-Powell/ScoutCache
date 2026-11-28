// Versleuteling die zowel in de browser als in Node (18+) werkt.
// - De toegangscode leidt (via PBKDF2) een sleutel én een opzoek-id af.
//   Zonder de juiste code is een puzzel dus niet te vinden en niet te lezen.
// - De beloning zit nog een laag dieper: versleuteld met de juiste oplossing.
//   Wie de broncode bekijkt, ziet alleen onleesbare blokken.

const subtle = globalThis.crypto.subtle;
const enc = new TextEncoder();
const dec = new TextDecoder();

export const ITERATIONS = 150000;

export function toB64(buf) {
  const bytes = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s);
}

export function fromB64(str) {
  const s = atob(str);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

function toHex(buf) {
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}

export function randomB64(len) {
  return toB64(globalThis.crypto.getRandomValues(new Uint8Array(len)));
}

// Leidt 384 bits af: 256 bits AES-sleutel + 128 bits opzoek-id.
export async function derive(secret, saltB64, iterations = ITERATIONS) {
  const base = await subtle.importKey('raw', enc.encode(String(secret)), 'PBKDF2', false, ['deriveBits']);
  const bits = await subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: fromB64(saltB64), iterations },
    base,
    384
  );
  const keyBytes = bits.slice(0, 32);
  const id = toHex(bits.slice(32, 48));
  const key = await subtle.importKey('raw', keyBytes, 'AES-GCM', false, ['encrypt', 'decrypt']);
  return { key, id };
}

export async function encryptJSON(obj, key) {
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const data = await subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(obj)));
  return { iv: toB64(iv), data: toB64(data) };
}

// Geeft null terug als de sleutel niet klopt (AES-GCM faalt dan).
export async function decryptJSON(box, key) {
  try {
    const plain = await subtle.decrypt({ name: 'AES-GCM', iv: fromB64(box.iv) }, key, fromB64(box.data));
    return JSON.parse(dec.decode(plain));
  } catch {
    return null;
  }
}

// Zet een oplossingsobject om naar één vaste tekst, ongeacht de volgorde van sleutels.
export function canon(value) {
  if (Array.isArray(value)) return '[' + value.map(canon).join(',') + ']';
  if (value && typeof value === 'object') {
    return '{' + Object.keys(value).sort().map(k => JSON.stringify(k) + ':' + canon(value[k])).join(',') + '}';
  }
  return JSON.stringify(value);
}
