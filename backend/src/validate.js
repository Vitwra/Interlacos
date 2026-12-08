// Validação de dados que chegam do navegador. Tudo que vem no corpo, na URL ou na query passa por aqui:
// nunca confie no tipo nem no tamanho do que o cliente manda.
import { HttpError } from './errors.js';

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const MAX_EMAIL = 120;

/** E-mail em minúsculas e sem espaços ('' se não for texto). */
export const cleanEmail = (email) => (typeof email === 'string' ? email.trim().toLowerCase() : '');

/** Confere o formato e o tamanho do e-mail; devolve a versão limpa. */
export function readEmail(value) {
  const email = cleanEmail(value);
  if (email.length > MAX_EMAIL || !EMAIL_RE.test(email)) throw new HttpError(400, 'E-mail inválido.');
  return email;
}

/**
 * Texto com tamanho mínimo e máximo, sem espaços nas pontas.
 * tooShort: mensagem quando falta texto (padrão: "Preencha <label>.").
 */
export function readText(value, label, { min = 0, max, tooShort } = {}) {
  const v = typeof value === 'string' ? value.trim() : '';
  if (v.length < min) throw new HttpError(400, tooShort ?? `Preencha ${label}.`);
  if (v.length > max) throw new HttpError(400, `${label[0].toUpperCase()}${label.slice(1)} pode ter até ${max} letras.`);
  return v;
}

/** Texto de mensagem (fórum, atendimento): pede um mínimo de letras. */
export const readMessage = (value, label, min, max) =>
  readText(value, label, { min, max, tooShort: `Escreva ${label} (pelo menos ${min} letras).` });

/**
 * A chave é própria do objeto (não herdada)?
 * Sem isso, nomes como "__proto__", "constructor" ou "toString" passam por "existe" e
 * podem alterar o protótipo de todos os objetos do servidor (prototype pollution).
 */
export const hasKey = (obj, key) => obj != null && typeof key === 'string' && Object.hasOwn(obj, key);

/** Valor de uma chave vinda do usuário, só se for própria do objeto. */
export const ownValue = (obj, key) => (hasKey(obj, key) ? obj[key] : undefined);

/** Texto sem acentos e em minúsculas, para buscas ("Lã" encontra "la"). */
export const normalizeText = (s) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
