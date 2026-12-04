import express from 'express';
import cors from 'cors';
import { createDb } from './db.js';
import { errorHandler, notFound } from './errors.js';
import produtosRouter from './routes/produtos.js';
import authRouter from './routes/auth.js';
import pedidosRouter from './routes/pedidos.js';

/**
 * Monta o app. Recebe as opções para os testes poderem usar um banco em memória.
 * @param {{ dbFile?: string|null, corsOrigin?: string }} options
 */
export function createApp({ dbFile = null, corsOrigin = 'http://localhost:5173' } = {}) {
  const db = createDb(dbFile);
  const app = express();

  app.use(cors({ origin: corsOrigin.split(',').map((s) => s.trim()) }));
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/saude', (_req, res) => res.json({ ok: true }));
  app.use('/api', produtosRouter(db));
  app.use('/api/auth', authRouter(db));
  app.use('/api/pedidos', pedidosRouter(db));

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
