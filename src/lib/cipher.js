/* ====================================================================
   WHAT LOCKS ARE MADE OF
   --------------------------------------------------------------------
   Keys that follow from other keys, boxes that open only with the right
   one, short names for long keys. What a closed room does with them is
   explained in seal.js. It is the only one to load this, and with it the
   libraries. (Browsers have all of it built in, but not on a page that
   comes from http://192.168.…, and whoever uses it has to wait each time.)
   Framework-free.
   ==================================================================== */

import { xchacha20poly1305 } from "@noble/ciphers/chacha.js";
import { hkdf } from "@noble/hashes/hkdf.js";
import { hmac } from "@noble/hashes/hmac.js";
import { sha256 } from "@noble/hashes/sha2.js";

export { equalBytes } from "@noble/ciphers/utils.js";
export { concatBytes, randomBytes } from "@noble/hashes/utils.js";

export const encode = (text) => new TextEncoder().encode(text);
export const decode = (bytes) => new TextDecoder().decode(bytes);

/** A number (a point in time, say) in eight bytes, and back. */
export function numberToBytes(n) {
  const bytes = new Uint8Array(8);
  new DataView(bytes.buffer).setFloat64(0, n);
  return bytes;
}
export const bytesToNumber = (bytes) => new DataView(bytes.buffer, bytes.byteOffset, 8).getFloat64(0);

/**
 * What follows from a secret for one purpose: whoever gets to know it can't tell anything else that follows from it.
 * @param {Uint8Array} secret
 * @param {string} purpose
 * @param {number} [size] in bytes
 * @param {Uint8Array} [salt]
 */
export const derive = (secret, purpose, size = 32, salt) => hkdf(sha256, secret, salt, encode(`qn1 ${purpose}`), size);

/** Something long in 32 bytes. Nobody finds anything else that comes to the same ones. */
export const digest = (bytes) => sha256(bytes);

/** Only whoever has the key can say this about something. */
export const proof = (key, about) => hmac(sha256, key, about).slice(0, 16);

const LETTERS = "abcdefghijklmnopqrstuvwxyz234567";
/** A short name for something long. It says nothing about it, and nobody finds anything else that goes by the same. */
export const nameFor = (bytes, letters) =>
  Array.from(sha256(bytes).subarray(0, letters), (byte) => LETTERS[byte % LETTERS.length]).join("");

/** So many bytes that belong to each box. With the same ones, a key must never be used twice. */
export const NONCE = 24;

/**
 * Close a box.
 * @param {Uint8Array} key 32 bytes
 * @param {Uint8Array} nonce
 * @param {Uint8Array} about What it is for. That isn't in the box, but it only opens for whoever says the same.
 * @param {Uint8Array} content
 */
export const box = (key, nonce, about, content) => xchacha20poly1305(key, nonce, about).encrypt(content);

/** What is in a box; null = it isn't meant for us, or somebody has tampered with it. */
export function unbox(key, nonce, about, closed) {
  try {
    return xchacha20poly1305(key, nonce, about).decrypt(closed);
  } catch {
    return null;
  }
}
