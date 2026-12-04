import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { HttpError } from '../errors.js';
import { hashPassword, checkPassword, createSession, endSession, requireAuth, publicUser } from '../auth.js';
import { createLimiter } from '../limits.js';

export const MIN_PASSWORD = 8;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const cleanEmail = (email) => (typeof email === 'string' ? email.trim().toLowerCase() : '');

export default function authRouter(db) {
  const router = Router();
  const auth = requireAuth(db);
  // Força bruta: até 5 erros por e-mail e 30 por IP a cada 15 minutos
  const byEmail = createLimiter({ max: 5, windowMs: 15 * 60 * 1000, message: 'Muitas tentativas. Espere 15 minutos e tente de novo.' });
  const byIp = createLimiter({ max: 30, windowMs: 15 * 60 * 1000, message: 'Muitas tentativas. Espere 15 minutos e tente de novo.' });

  // POST /api/auth/cadastro { nome, email, senha, aceite: true } (aceite dos termos e da política de privacidade)
  router.post('/cadastro', (req, res) => {
    const { nome, senha } = req.body ?? {};
    const email = cleanEmail(req.body?.email);

    if (typeof nome !== 'string' || !nome.trim()) throw new HttpError(400, 'Informe seu nome.');
    if (!EMAIL_RE.test(email)) throw new HttpError(400, 'E-mail inválido.');
    if (typeof senha !== 'string' || senha.length < MIN_PASSWORD) throw new HttpError(400, `A senha precisa ter pelo menos ${MIN_PASSWORD} caracteres.`);
    if (req.body?.aceite !== true) throw new HttpError(400, 'Para criar a conta, aceite os termos de uso e a política de privacidade.');
    if (db.data.users.some((u) => u.email === email)) throw new HttpError(409, 'Já existe uma conta com esse e-mail.');

    const user = {
      id: randomUUID(),
      name: nome.trim(),
      email,
      phone: null,
      passwordHash: hashPassword(senha),
      createdAt: new Date().toISOString(),
      consentAt: new Date().toISOString(), // LGPD: quando aceitou os termos
    };
    db.data.users.push(user);
    db.save();

    res.status(201).json({ token: createSession(db, user.id), usuario: publicUser(db, user) });
  });

  // POST /api/auth/login { email, senha }
  router.post('/login', (req, res) => {
    const email = cleanEmail(req.body?.email);
    const senha = req.body?.senha;
    byEmail.check(email);
    byIp.check(req.ip);
    const user = db.data.users.find((u) => u.email === email);

    if (!user || typeof senha !== 'string' || !checkPassword(senha, user.passwordHash)) {
      byEmail.hit(email);
      byIp.hit(req.ip);
      throw new HttpError(401, 'E-mail ou senha incorretos.');
    }
    byEmail.reset(email);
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

  // DELETE /api/auth/eu { senha } → exclui a conta (LGPD). Pedidos ficam para o histórico das
  // produtoras, sem o endereço; fórum e atendimento passam a mostrar "Conta excluída".
  router.delete('/eu', auth, (req, res) => {
    const senha = req.body?.senha;
    if (typeof senha !== 'string' || !checkPassword(senha, req.user.passwordHash)) throw new HttpError(401, 'Senha incorreta.');
    const open = db.data.orders.filter((o) => o.userId === req.user.id && o.status >= 1 && o.status <= 3);
    if (open.length) throw new HttpError(409, `Você tem ${open.length === 1 ? 'um pedido' : `${open.length} pedidos`} em andamento. Espere a entrega ou cancele antes.`);
    for (const o of db.data.orders.filter((x) => x.userId === req.user.id)) {
      o.address = null;
      o.userId = null; // anonimizado
    }
    db.data.sessions = db.data.sessions.filter((s) => s.userId !== req.user.id);
    db.data.users = db.data.users.filter((u) => u !== req.user);
    db.save();
    res.status(204).end();
  });

  return router;
}
