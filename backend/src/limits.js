// Limite simples de tentativas (em memória). Protege login e formulários contra abuso.
import { HttpError } from './errors.js';

export function createLimiter({ max, windowMs, message }) {
  const hits = new Map(); // chave → horários das tentativas

  const recent = (key) => {
    const now = Date.now();
    const list = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
    hits.set(key, list);
    return list;
  };

  return {
    /** Lança 429 se a chave já passou do limite. */
    check(key) {
      if (recent(key).length >= max) throw new HttpError(429, message);
    },
    hit(key) { recent(key).push(Date.now()); },
    reset(key) { hits.delete(key); },
  };
}

/** Nome mostrado em público: "Ana T." (produtora aparece com o nome da produção). */
export function displayName(db, user) {
  if (!user) return 'Conta excluída';
  if (db.isAdmin(user.email)) return 'Equipe Interlaços';
  const maker = db.makerOf(user.email);
  if (maker) return maker;
  const [first, ...rest] = user.name.trim().split(/\s+/);
  return rest.length ? `${first} ${rest.at(-1)[0]}.` : first;
}

export const roleOf = (db, user) => (!user ? 'cliente' : db.isAdmin(user.email) ? 'equipe' : db.makerOf(user.email) ? 'produtora' : 'cliente');
