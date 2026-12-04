import { randomBytes, scryptSync, timingSafeEqual, createHash } from 'node:crypto';
import { HttpError } from './errors.js';

const SESSION_DAYS = 30;

export function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function checkPassword(password, stored) {
  const [salt, hash] = stored.split(':');
  const given = scryptSync(password, salt, 64);
  return timingSafeEqual(given, Buffer.from(hash, 'hex'));
}

const sha256 = (value) => createHash('sha256').update(value).digest('hex');

/** Cria uma sessão e devolve o token. Só o hash do token fica salvo. */
export function createSession(db, userId) {
  const token = randomBytes(32).toString('hex');
  const expiresAt = Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000;
  db.data.sessions.push({ tokenHash: sha256(token), userId, expiresAt });
  db.save();
  return token;
}

export function endSession(db, token) {
  const tokenHash = sha256(token);
  db.data.sessions = db.data.sessions.filter((s) => s.tokenHash !== tokenHash);
  db.save();
}

/** Usuário do token, se houver um válido; senão null (para rotas públicas). */
export function currentUser(db, req) {
  const [scheme, token] = (req.get('authorization') || '').split(' ');
  if (scheme !== 'Bearer' || !token) return null;
  const session = db.data.sessions.find((s) => s.tokenHash === sha256(token));
  if (!session || session.expiresAt < Date.now()) return null;
  return db.data.users.find((u) => u.id === session.userId) ?? null;
}

/** Middleware: exige "Authorization: Bearer <token>" e coloca o usuário em req.user. */
export function requireAuth(db) {
  return (req, _res, next) => {
    const [scheme, token] = (req.get('authorization') || '').split(' ');
    if (scheme !== 'Bearer' || !token) throw new HttpError(401, 'Faça login para continuar.');

    const session = db.data.sessions.find((s) => s.tokenHash === sha256(token));
    if (!session || session.expiresAt < Date.now()) throw new HttpError(401, 'Sessão expirada. Entre de novo.');

    const user = db.data.users.find((u) => u.id === session.userId);
    if (!user) throw new HttpError(401, 'Sessão inválida.');

    req.user = user;
    req.token = token;
    next();
  };
}

/**
 * Dados do usuário que podem sair na resposta (sem a senha).
 * role: 'produtora' quando o e-mail está na lista PRODUTORAS; senão 'cliente'.
 */
export function publicUser(db, user) {
  const { id, name, email, phone, createdAt, favorites = [], addresses = [] } = user;
  const maker = db.makerOf(email);
  return {
    id, name, email, phone, createdAt, favorites, addresses,
    role: maker ? 'produtora' : 'cliente', maker, admin: db.isAdmin(email),
  };
}

/** Middleware: só administração. Use depois de requireAuth. */
export function requireAdmin(db) {
  return (req, _res, next) => {
    if (!db.isAdmin(req.user.email)) throw new HttpError(403, 'Esta área é só para a administração.');
    next();
  };
}

/** Middleware: só deixa passar contas de produtora. Use depois de requireAuth. */
export function requireMaker(db) {
  return (req, _res, next) => {
    const maker = db.makerOf(req.user.email);
    if (!maker) throw new HttpError(403, 'Esta área é só para produtoras.');
    req.maker = maker;
    next();
  };
}
