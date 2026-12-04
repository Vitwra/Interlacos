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

/**
 * Monta o app. Recebe as opções para os testes poderem usar um banco em memória.
 * @param {{ dbFile?: string|null, corsOrigin?: string, produtoras?: Record<string, string> }} options
 *   produtoras: e-mail → nome da produtora (como aparece nos produtos)
 *   admins: e-mails com acesso à administração
 *   uploadsDir: pasta das fotos (padrão: "uploads" ao lado do db.json; nos testes, uma pasta temporária)
 */
export function createApp({ dbFile = null, corsOrigin = 'http://localhost:5173', produtoras = {}, admins = [], uploadsDir } = {}) {
  const db = createDb(dbFile);
  const dir = uploadsDir ?? (dbFile ? join(dirname(resolve(dbFile)), 'uploads') : join(tmpdir(), `interlacos-test-${process.pid}`));
  db.photos = createPhotoStore(dir);
  const makers = Object.fromEntries(Object.entries(produtoras).map(([email, maker]) => [email.trim().toLowerCase(), maker.trim()]));
  // Produtoras do .env (fixas) + as cadastradas pela administração (db.data.makerAccounts)
  db.envMakers = makers;
  db.makerOf = (email) => makers[email] ?? db.data.makerAccounts.find((m) => m.email === email)?.maker ?? null;
  const adminSet = new Set(admins.map((e) => e.trim().toLowerCase()).filter(Boolean));
  db.isAdmin = (email) => adminSet.has(email);
  const app = express();

  app.use(cors({ origin: corsOrigin.split(',').map((s) => s.trim()) }));
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/saude', (_req, res) => res.json({ ok: true }));
  // Fotos enviadas pelas produtoras. nosniff: o navegador não tenta "adivinhar" outro tipo.
  app.use('/api/uploads', express.static(dir, {
    maxAge: '7d',
    immutable: true, // cada foto nova ganha outro nome
    setHeaders: (res) => res.set('X-Content-Type-Options', 'nosniff'),
  }));
  app.use('/api', produtosRouter(db));
  app.use('/api/auth', authRouter(db));
  app.use('/api/pedidos', pedidosRouter(db));
  app.use('/api', contaRouter(db));
  app.use('/api', adminRouter(db));
  app.use('/api/feiras', feirasRouter(db));
  app.use('/api/atendimentos', atendimentoRouter(db));
  app.use('/api/forum', forumRouter(db));
  app.use('/api/produtora', produtoraRouter(db));

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
