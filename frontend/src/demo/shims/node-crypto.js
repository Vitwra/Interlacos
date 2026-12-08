// node:crypto para o navegador, com os mesmos resultados do Node (o scrypt e o SHA-256 batem byte a byte:
// as senhas das contas de demonstração, geradas pelo servidor, funcionam aqui).
import { Buffer } from 'buffer';
import { scrypt } from '@noble/hashes/scrypt.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { utf8ToBytes } from '@noble/hashes/utils.js';

const bytes = (v) => (typeof v === 'string' ? utf8ToBytes(v) : new Uint8Array(v));

export const randomBytes = (n) => Buffer.from(crypto.getRandomValues(new Uint8Array(n)));
export const randomUUID = () => crypto.randomUUID();

/** Inteiro aleatório em [min, max) sem viés (como o do Node). */
export function randomInt(a, b) {
  const [min, max] = b === undefined ? [0, a] : [a, b];
  const range = max - min;
  const limit = Math.floor(0x100000000 / range) * range;
  const buf = new Uint32Array(1);
  do crypto.getRandomValues(buf); while (buf[0] >= limit);
  return min + (buf[0] % range);
}

// mesmos parâmetros padrão do scryptSync do Node
export const scryptSync = (password, salt, keylen) => Buffer.from(scrypt(bytes(password), bytes(salt), { N: 16384, r: 8, p: 1, dkLen: keylen }));

export function timingSafeEqual(a, b) {
  if (a.length !== b.length) throw new RangeError('Input buffers must have the same byte length');
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a[i] ^ b[i];
  return diff === 0;
}

export function createHash(algorithm) {
  if (algorithm !== 'sha256') throw new Error(`Hash ${algorithm} não disponível na demonstração`);
  const parts = [];
  const hash = {
    update(value) { parts.push(bytes(value)); return hash; },
    digest(encoding) {
      const out = Buffer.from(sha256(Buffer.concat(parts.map((p) => Buffer.from(p)))));
      return encoding ? out.toString(encoding) : out;
    },
  };
  return hash;
}
