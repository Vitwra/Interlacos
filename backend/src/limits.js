// Limite de tentativas. Protege login, cadastro, códigos e formulários contra abuso.
import { createHash } from 'node:crypto';
import { HttpError } from './errors.js';

/**
 * @param {{ max: number, windowMs: number, message: string, maxKeys?: number, db?: object, name?: string }} options
 *   maxKeys: quantas chaves guardar no máximo. Um ataque com milhares de e-mails ou IPs
 *     diferentes não consegue encher a memória: as usadas há mais tempo saem primeiro.
 *   db + name: grava as tentativas no banco (db.data.limits[name]). Assim reiniciar o servidor
 *     não zera o limite, e quem está chutando senha continua bloqueado. As chaves (e-mail, IP) vão
 *     só como hash, e tentativas vencidas são apagadas ao gravar: o banco não guarda dado pessoal à toa.
 */
export function createLimiter({ max, windowMs, message, maxKeys = 10_000, db = null, name = null }) {
  const persistent = !!(db && name);
  const keyOf = (key) => (persistent ? createHash('sha256').update(`${name}:${key}`).digest('hex').slice(0, 32) : String(key));
  const saved = persistent ? (db.data.limits ??= {})[name] ?? {} : {};
  // chave → horários das tentativas (o Map mantém a ordem); vencidas ficam de fora já ao carregar
  const hits = new Map(Object.entries(saved).map(([k, list]) => [k, list.filter((t) => Date.now() - t < windowMs)]).filter(([, list]) => list.length));

  const persist = () => {
    if (!persistent) return;
    const now = Date.now();
    const live = [...hits].map(([k, list]) => [k, list.filter((t) => now - t < windowMs)]).filter(([, list]) => list.length);
    db.data.limits[name] = Object.fromEntries(live);
    db.save();
  };

  const recent = (key) => {
    const now = Date.now();
    const list = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
    hits.delete(key); // reinsere no fim: as chaves usadas há mais tempo ficam no começo
    if (list.length) hits.set(key, list);
    return list;
  };

  return {
    /** Lança 429 se a chave já passou do limite. */
    check(key) {
      if (recent(keyOf(key)).length >= max) throw new HttpError(429, message);
    },
    hit(key) {
      const k = keyOf(key);
      hits.set(k, [...recent(k), Date.now()]);
      if (hits.size > maxKeys) hits.delete(hits.keys().next().value);
      persist();
    },
    reset(key) {
      if (hits.delete(keyOf(key))) persist();
    },
  };
}
