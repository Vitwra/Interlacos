import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { HttpError } from '../errors.js';
import { hashPassword, checkPassword, createSession, endSession, requireAuth, publicUser } from '../auth.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const cleanEmail = (email) => (typeof email === 'string' ? email.trim().toLowerCase() : '');

export default function authRouter(db) {
  const router = Router();
  const auth = requireAuth(db);

  // POST /api/auth/cadastro { nome, email, senha }
  router.post('/cadastro', (req, res) => {
    const { nome, senha } = req.body ?? {};
    const email = cleanEmail(req.body?.email);

    if (typeof nome !== 'string' || !nome.trim()) throw new HttpError(400, 'Informe seu nome.');
    if (!EMAIL_RE.test(email)) throw new HttpError(400, 'E-mail inválido.');
    if (typeof senha !== 'string' || senha.length < 6) throw new HttpError(400, 'A senha precisa ter pelo menos 6 caracteres.');
    if (db.data.users.some((u) => u.email === email)) throw new HttpError(409, 'Já existe uma conta com esse e-mail.');

    const user = {
      id: randomUUID(),
      name: nome.trim(),
      email,
      phone: null,
      passwordHash: hashPassword(senha),
      createdAt: new Date().toISOString(),
    };
    db.data.users.push(user);
    db.save();

    res.status(201).json({ token: createSession(db, user.id), usuario: publicUser(db, user) });
  });

  // POST /api/auth/login { email, senha }
  router.post('/login', (req, res) => {
    const email = cleanEmail(req.body?.email);
    const senha = req.body?.senha;
    const user = db.data.users.find((u) => u.email === email);

    if (!user || typeof senha !== 'string' || !checkPassword(senha, user.passwordHash)) {
      throw new HttpError(401, 'E-mail ou senha incorretos.');
    }
    res.json({ token: createSession(db, user.id), usuario: publicUser(db, user) });
  });

  router.post('/sair', auth, (req, res) => {
    endSession(db, req.token);
    res.status(204).end();
  });

  // GET /api/auth/eu → dados de quem está logado
  router.get('/eu', auth, (req, res) => res.json(publicUser(db, req.user)));

  // PATCH /api/auth/eu { nome?, telefone? }
  router.patch('/eu', auth, (req, res) => {
    const { nome, telefone } = req.body ?? {};
    if (nome !== undefined) {
      if (typeof nome !== 'string' || !nome.trim()) throw new HttpError(400, 'Informe seu nome.');
      req.user.name = nome.trim();
    }
    if (telefone !== undefined) {
      if (telefone !== null && typeof telefone !== 'string') throw new HttpError(400, 'Telefone inválido.');
      req.user.phone = telefone?.trim() || null;
    }
    db.save();
    res.json(publicUser(db, req.user));
  });

  return router;
}
