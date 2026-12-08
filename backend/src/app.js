import express from 'express';
import cors from 'cors';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { createDb } from './db.js';
import { createPhotoStore } from './uploads.js';
import { errorHandler, notFound } from './errors.js';
import produtosRouter from './routes/produtos.js';
import authRouter from './routes/auth.js';
import pedidosRouter from './routes/pedidos.js';
import contaRouter from './routes/conta.js';
import adminRouter from './routes/admin.js';
import feirasRouter from './routes/feiras.js';
import atendimentoRouter from './routes/atendimento.js';
import forumRouter from './routes/forum.js';
import produtoraRouter from './routes/produtora.js';
import impactoRouter from './routes/impacto.js';
import cuponsRouter from './routes/cupons.js';
import { isActive } from './makerAccounts.js';
import { hasKey } from './validate.js';

/**
 * Monta o app. Recebe as opções para os testes poderem usar um banco em memória.
 * @param {{ dbFile?: string|null, corsOrigin?: string, produtoras?: Record<string, string> }} options
 *   produtoras: e-mail → nome da produtora (como aparece nos produtos)
 *   admins: e-mails com acesso à administração
 *   uploadsDir: pasta das fotos (padrão: "uploads" ao lado do db.json; nos testes, uma pasta temporária)
 *   trustProxy: quantos proxies (Nginx, hospedagem) ficam na frente da API. Sem isso, atrás de um proxy
 *     todo mundo teria o mesmo IP e o limite de tentativas por IP bloquearia todos juntos.
 *   signupsPerHour: cadastros por IP a cada hora (os testes, que criam muitas contas, aumentam).
 *   siteDir: pasta do site já compilado (frontend/dist). Em produção o mesmo servidor entrega o site e a
 *     API no mesmo endereço, o que o cookie de sessão pede (SameSite=Strict) e dispensa o CORS.
 */
export function createApp({ dbFile = null, corsOrigin = 'http://localhost:5173', produtoras = {}, admins = [], uploadsDir, trustProxy = 0, signupsPerHour = 10, siteDir = null } = {}) {
  const db = createDb(dbFile);
  const dir = uploadsDir ?? (dbFile ? join(dirname(resolve(dbFile)), 'uploads') : join(tmpdir(), `interlacos-test-${process.pid}`));
  db.photos = createPhotoStore(dir);
  const makers = Object.fromEntries(Object.entries(produtoras).map(([email, maker]) => [email.trim().toLowerCase(), maker.trim()]));
  // Produtoras do .env (fixas) + as cadastradas pela administração (db.data.makerAccounts)
  db.envMakers = makers;
  // o acesso pelo site só vale depois que a produtora ativou com o código de convite (makerAccounts.js)
  db.makerOf = (email) => (hasKey(makers, email) ? makers[email] : null)
    ?? db.data.makerAccounts.find((m) => m.email === email && isActive(m))?.maker ?? null;
  const adminSet = new Set(admins.map((e) => e.trim().toLowerCase()).filter(Boolean));
  db.isAdmin = (email) => adminSet.has(email);
  db.allowedOrigins = corsOrigin.split(',').map((s) => s.trim()); // o site (para o cookie de sessão)
  const app = express();
  app.locals.db = db; // acesso ao banco para a demonstração no navegador (frontend/src/demo)
  app.disable('x-powered-by'); // não conta para quem ataca qual servidor é
  if (trustProxy) app.set('trust proxy', trustProxy);

  app.use(securityHeaders);
  app.use(cors({ origin: db.allowedOrigins, credentials: true }));
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/saude', (_req, res) => res.json({ ok: true }));
  // Fotos enviadas (produtos, perfis, avaliações). Os cabeçalhos de proteção valem aqui também.
  app.use('/api/uploads', express.static(dir, {
    maxAge: '7d',
    immutable: true, // cada foto nova ganha outro nome
  }));
  app.use('/api', produtosRouter(db));
  app.use('/api/auth', authRouter(db, { signupsPerHour }));
  app.use('/api/pedidos', pedidosRouter(db));
  app.use('/api', contaRouter(db));
  app.use('/api/cupons', cuponsRouter(db));
  app.use('/api/admin', adminRouter(db));
  app.use('/api/feiras', feirasRouter(db));
  app.use('/api/atendimentos', atendimentoRouter(db));
  app.use('/api/forum', forumRouter(db));
  app.use('/api/produtora', produtoraRouter(db));
  app.use('/api/impacto', impactoRouter(db));

  app.use('/api', notFound); // rota da API que não existe: 404 em JSON
  if (siteDir) serveSite(app, siteDir);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}

/**
 * O site compilado: arquivos com hash no nome ficam em cache por um ano; qualquer outro endereço
 * (/perfil, /produtos…) recebe o index.html, e o React Router decide a tela.
 * A CSP do site libera só o próprio endereço e as fontes do Google.
 */
const SITE_CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com", // estilos inline do React (cores, fios)
  'font-src https://fonts.gstatic.com',
  "img-src 'self' data: blob:", // prévia da foto antes de enviar
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

function serveSite(app, siteDir) {
  const root = resolve(siteDir);
  const siteHeaders = (_req, res, next) => { res.set('Content-Security-Policy', SITE_CSP); next(); };
  app.use('/assets', siteHeaders, express.static(join(root, 'assets'), { maxAge: '1y', immutable: true, fallthrough: false }));
  app.use(siteHeaders, express.static(root, { index: false, maxAge: '1h' }));
  app.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    res.set({ 'Content-Security-Policy': SITE_CSP, 'Cache-Control': 'no-cache' });
    res.sendFile(join(root, 'index.html'));
  });
}

/**
 * Cabeçalhos de proteção em todas as respostas da API (que só devolve JSON e fotos):
 * - nosniff: o navegador não "adivinha" outro tipo (uma foto nunca vira script);
 * - CSP sem nenhuma origem e frame-ancestors none: nada da API roda como página nem abre dentro de outro site;
 * - no-referrer: o endereço não vaza para outros sites.
 */
function securityHeaders(_req, res, next) {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
    'Referrer-Policy': 'no-referrer',
    'Cross-Origin-Opener-Policy': 'same-origin',
  });
  next();
}
