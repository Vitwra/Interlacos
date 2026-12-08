import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { HttpError } from '../errors.js';
import {
  hashPassword, checkPassword, checkLogin, startSession, endSession, endUserSessions, clearSessionCookie,
  requireAuth, publicUser, MIN_PASSWORD, MAX_PASSWORD,
} from '../auth.js';
import { createLimiter } from '../limits.js';
import { cleanEmail, readEmail, readText } from '../validate.js';
import { requestReset, resetPassword, readContact } from '../passwordReset.js';
import { revokeMakerAccess } from '../makerAccounts.js';

const readName = (value) => readText(value, 'seu nome', { min: 1, max: 80 });
const MAX_PHONE = 20;

export default function authRouter(db, { signupsPerHour = 10 } = {}) {
  const router = Router();
  const auth = requireAuth(db);
  // Força bruta: até 5 erros por e-mail e 30 por IP a cada 15 minutos
  const byEmail = createLimiter({ db, name: 'login-email', max: 5, windowMs: 15 * 60 * 1000, message: 'Muitas tentativas. Espere 15 minutos e tente de novo.' });
  const byIp = createLimiter({ db, name: 'login-ip', max: 30, windowMs: 15 * 60 * 1000, message: 'Muitas tentativas. Espere 15 minutos e tente de novo.' });
  // cadastro em massa (contas falsas) e senha errada ao excluir a conta
  const signups = createLimiter({ db, name: 'cadastro', max: signupsPerHour, windowMs: 60 * 60 * 1000, message: 'Muitos cadastros seguidos. Tente mais tarde.' });
  const deletes = createLimiter({ db, name: 'excluir-conta', max: 5, windowMs: 15 * 60 * 1000, message: 'Muitas tentativas. Espere 15 minutos e tente de novo.' });

  // POST /api/auth/cadastro { nome, email, senha, aceite: true } (aceite dos termos e da política de privacidade)
  router.post('/cadastro', (req, res) => {
    signups.check(req.ip);
    const senha = req.body?.senha;
    const nome = readName(req.body?.nome);
    const email = readEmail(req.body?.email);
    if (typeof senha !== 'string' || senha.length < MIN_PASSWORD) throw new HttpError(400, `A senha precisa ter pelo menos ${MIN_PASSWORD} caracteres.`);
    if (senha.length > MAX_PASSWORD) throw new HttpError(400, `A senha pode ter até ${MAX_PASSWORD} caracteres.`);
    if (req.body?.aceite !== true) throw new HttpError(400, 'Para criar a conta, aceite os termos de uso e a política de privacidade.');
    if (db.data.users.some((u) => u.email === email)) throw new HttpError(409, 'Já existe uma conta com esse e-mail.');

    const user = {
      id: randomUUID(),
      name: nome,
      email,
      phone: null,
      passwordHash: hashPassword(senha),
      createdAt: new Date().toISOString(),
      consentAt: new Date().toISOString(), // LGPD: quando aceitou os termos
    };
    db.data.users.push(user);
    signups.hit(req.ip);
    db.save();

    res.status(201).json(startSession(db, req, res, user));
  });

  // ---------- esqueci minha senha (sem login) ----------
  const resetRequests = createLimiter({ db, name: 'recuperar', max: 5, windowMs: 60 * 60 * 1000, message: 'Muitos pedidos seguidos. Tente mais tarde.' });
  const resetTries = createLimiter({ db, name: 'redefinir', max: 5, windowMs: 15 * 60 * 1000, message: 'Muitas tentativas. Espere 15 minutos e tente de novo.' });

  // POST /api/auth/recuperar { email, contato? } → sempre 202, exista a conta ou não
  router.post('/recuperar', (req, res) => {
    resetRequests.check(req.ip);
    const email = readEmail(req.body?.email);
    const contato = readContact(req.body?.contato);
    resetRequests.hit(req.ip);
    requestReset(db, email, contato);
    db.save();
    res.status(202).json({ mensagem: 'Pedido recebido. Se houver uma conta com esse e-mail, a equipe vai entrar em contato pelo telefone cadastrado.' });
  });

  // POST /api/auth/redefinir { email, codigo, senha } → troca a senha com o código que a equipe passou
  router.post('/redefinir', (req, res) => {
    const email = cleanEmail(req.body?.email);
    resetTries.check(email);
    resetTries.check(req.ip);
    try {
      resetPassword(db, email, req.body?.codigo, req.body?.senha);
    } catch (err) {
      resetTries.hit(email);
      resetTries.hit(req.ip);
      throw err;
    }
    db.save();
    res.json({ mensagem: 'Senha trocada. Entre com a senha nova.' });
  });

  // POST /api/auth/login { email, senha }
  router.post('/login', (req, res) => {
    const email = cleanEmail(req.body?.email);
    const senha = req.body?.senha;
    byEmail.check(email);
    byIp.check(req.ip);
    const user = db.data.users.find((u) => u.email === email);

    if (!checkLogin(user, senha)) {
      byEmail.hit(email);
      byIp.hit(req.ip);
      throw new HttpError(401, 'E-mail ou senha incorretos.');
    }
    byEmail.reset(email);
    res.json(startSession(db, req, res, user));
  });

  router.post('/sair', auth, (req, res) => {
    endSession(db, req.token);
    clearSessionCookie(req, res);
    res.status(204).end();
  });

  // GET /api/auth/eu → dados de quem está logado
  router.get('/eu', auth, (req, res) => res.json(publicUser(db, req.user)));

  // PATCH /api/auth/eu { nome?, telefone? }
  router.patch('/eu', auth, (req, res) => {
    const { nome, telefone } = req.body ?? {};
    if (nome !== undefined) req.user.name = readName(nome);
    if (telefone !== undefined) {
      if (telefone !== null && typeof telefone !== 'string') throw new HttpError(400, 'Telefone inválido.');
      if ((telefone ?? '').trim().length > MAX_PHONE) throw new HttpError(400, 'Telefone inválido.');
      req.user.phone = telefone?.trim() || null;
    }
    db.save();
    res.json(publicUser(db, req.user));
  });

  // DELETE /api/auth/eu { senha } → exclui a conta (LGPD). Pedidos ficam para o histórico das
  // produtoras, sem o endereço; fórum e atendimento passam a mostrar "Conta excluída".
  router.delete('/eu', auth, (req, res) => {
    deletes.check(req.user.id);
    if (!checkPassword(req.body?.senha, req.user.passwordHash)) {
      deletes.hit(req.user.id); // alguém com o celular destravado não fica chutando a senha
      throw new HttpError(401, 'Senha incorreta.');
    }
    const open = db.data.orders.filter((o) => o.userId === req.user.id && o.status >= 1 && o.status <= 3);
    if (open.length) throw new HttpError(409, `Você tem ${open.length === 1 ? 'um pedido' : `${open.length} pedidos`} em andamento. Espere a entrega ou cancele antes.`);
    // produtora: o acesso sai junto (quem criar outra conta com o e-mail precisa de um convite novo)
    revokeMakerAccess(db, req.user.email);
    for (const o of db.data.orders.filter((x) => x.userId === req.user.id)) {
      o.address = null;
      o.userId = null; // anonimizado
    }
    endUserSessions(db, req.user.id);
    db.data.passwordResets = (db.data.passwordResets ?? []).filter((r) => r.userId !== req.user.id); // tinha o contato
    db.data.users = db.data.users.filter((u) => u !== req.user);
    db.save();
    clearSessionCookie(req, res);
    res.status(204).end();
  });

  return router;
}
