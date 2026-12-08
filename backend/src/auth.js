// Senhas, sessões e quem pode acessar o quê.
import { randomBytes, scryptSync, timingSafeEqual, createHash } from 'node:crypto';
import { HttpError } from './errors.js';

const SESSION_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;
export const MIN_PASSWORD = 8;
export const MAX_PASSWORD = 128; // o scrypt gasta CPU: senha gigante seria um jeito fácil de travar o servidor

export function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function checkPassword(password, stored) {
  if (typeof password !== 'string' || password.length > MAX_PASSWORD) return false;
  const [salt, hash] = stored.split(':');
  const given = scryptSync(password, salt, 64);
  return timingSafeEqual(given, Buffer.from(hash, 'hex'));
}

// Usado quando o e-mail não existe: a resposta demora o mesmo que com um e-mail cadastrado,
// então o tempo não revela quem tem conta.
const DUMMY_HASH = hashPassword(randomBytes(16).toString('hex'));
export const checkLogin = (user, password) => checkPassword(password, user?.passwordHash ?? DUMMY_HASH) && !!user;

export const sha256 = (value) => createHash('sha256').update(value).digest('hex');

// ---------- onde o token viaja ----------
// No site, a sessão vai num cookie HttpOnly: nenhum script da página consegue ler (um XSS não rouba a sessão).
// Clientes de API (testes, script de demonstração) pedem o token no corpo com "X-Auth-Mode: bearer"
// e mandam de volta em "Authorization: Bearer <token>".
export const SESSION_COOKIE = 'sid';
const UNSAFE = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function cookieValue(req, name) {
  for (const part of (req.get('cookie') || '').split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return decodeURIComponent(v.join('='));
  }
  return null;
}

/** Token da requisição e por onde veio: 'bearer' (cabeçalho) ou 'cookie'. */
function readToken(req) {
  const [scheme, token] = (req.get('authorization') || '').split(' ');
  if (scheme === 'Bearer' && token) return { token, via: 'bearer' };
  const cookie = cookieValue(req, SESSION_COOKIE);
  return cookie ? { token: cookie, via: 'cookie' } : null;
}

const cookieOptions = (req) => ({
  httpOnly: true,
  sameSite: 'strict', // outro site não consegue usar a sessão (proteção contra CSRF)
  secure: req.secure, // em produção com HTTPS (e TRUST_PROXY atrás de proxy), só trafega cifrado
  path: '/api',
});

/**
 * Abre a sessão depois do login ou cadastro: grava o cookie e devolve o que vai no corpo da resposta.
 * O token só vai no corpo para quem pediu (cliente de API).
 */
export function startSession(db, req, res, user) {
  const token = createSession(db, user.id);
  res.cookie(SESSION_COOKIE, token, { ...cookieOptions(req), maxAge: SESSION_DAYS * DAY_MS });
  return { ...(req.get('x-auth-mode') === 'bearer' ? { token } : {}), usuario: publicUser(db, user) };
}

export const clearSessionCookie = (req, res) => res.clearCookie(SESSION_COOKIE, cookieOptions(req));

/** Cria uma sessão e devolve o token. Só o hash do token fica salvo; sessões vencidas são apagadas. */
export function createSession(db, userId) {
  const now = Date.now();
  const token = randomBytes(32).toString('hex');
  db.data.sessions = db.data.sessions.filter((s) => s.expiresAt > now);
  db.data.sessions.push({ tokenHash: sha256(token), userId, expiresAt: now + SESSION_DAYS * DAY_MS });
  db.save();
  return token;
}

export function endSession(db, token) {
  const tokenHash = sha256(token);
  db.data.sessions = db.data.sessions.filter((s) => s.tokenHash !== tokenHash);
  db.save();
}

/** Encerra as sessões de um usuário (todas, ou todas menos a atual). */
export function endUserSessions(db, userId, { except } = {}) {
  const keep = except ? sha256(except) : null;
  db.data.sessions = db.data.sessions.filter((s) => s.userId !== userId || s.tokenHash === keep);
}

/**
 * Lê a sessão do cabeçalho ou do cookie.
 * @returns {{ user, token, via } | { error: string } | null} null = sem sessão
 */
function readSession(db, req) {
  const found = readToken(req);
  if (!found) return null;
  const { token, via } = found;
  const session = db.data.sessions.find((s) => s.tokenHash === sha256(token));
  if (!session || session.expiresAt < Date.now()) return { error: 'Sessão expirada. Entre de novo.' };
  const user = db.data.users.find((u) => u.id === session.userId);
  return user ? { user, token, via } : { error: 'Sessão inválida.' };
}

/** Usuário do token, se houver um válido; senão null (para rotas públicas). */
export const currentUser = (db, req) => readSession(db, req)?.user ?? null;

/**
 * Middleware: exige login e coloca o usuário em req.user.
 * Com cookie, pedidos que mudam algo precisam vir do próprio site (Origin permitido): mais uma barreira
 * contra CSRF, além do SameSite.
 */
export function requireAuth(db) {
  return (req, _res, next) => {
    const session = readSession(db, req);
    if (!session) throw new HttpError(401, 'Faça login para continuar.');
    if (session.error) throw new HttpError(401, session.error);
    const origin = req.get('origin');
    const sameSite = origin === `${req.protocol}://${req.get('host')}`; // site e API no mesmo endereço
    if (session.via === 'cookie' && UNSAFE.has(req.method) && origin && !sameSite && !db.allowedOrigins.includes(origin)) {
      throw new HttpError(403, 'Pedido de outro site recusado.');
    }
    req.user = session.user;
    req.token = session.token;
    next();
  };
}

/**
 * Dados do usuário que podem sair na resposta (sem a senha).
 * role: 'produtora' quando o e-mail é de uma produtora; senão 'cliente'.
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
