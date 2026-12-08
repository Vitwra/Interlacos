// Favoritos, endereços e ativação do acesso de produtora do usuário logado.
import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { HttpError } from '../errors.js';
import { requireAuth, publicUser } from '../auth.js';
import { claimInvite } from '../makerAccounts.js';
import { createLimiter } from '../limits.js';

const MAX_ADDRESSES = 10;
const UFS = 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ');

/** Valida e limpa os campos de um endereço vindo do formulário. */
function readAddress(body = {}) {
  const text = (field, label, { required = true, max = 120 } = {}) => {
    const value = typeof body[field] === 'string' ? body[field].trim() : '';
    if (required && !value) throw new HttpError(400, `Preencha ${label}.`);
    if (value.length > max) throw new HttpError(400, `${label[0].toUpperCase()}${label.slice(1)} está muito longo.`);
    return value;
  };
  const cep = text('cep', 'o CEP').replace(/\D/g, '');
  if (cep.length !== 8) throw new HttpError(400, 'O CEP precisa ter 8 números.');
  const uf = text('uf', 'o estado (UF)').toUpperCase();
  if (!UFS.includes(uf)) throw new HttpError(400, 'Estado (UF) inválido.');

  return {
    apelido: text('apelido', 'o apelido', { required: false, max: 40 }) || 'Casa',
    rua: text('rua', 'a rua e o número'),
    complemento: text('complemento', 'o complemento', { required: false, max: 80 }),
    bairro: text('bairro', 'o bairro', { max: 80 }),
    cidade: text('cidade', 'a cidade', { max: 80 }),
    uf,
    cep: `${cep.slice(0, 5)}-${cep.slice(5)}`,
  };
}

export default function contaRouter(db) {
  const router = Router();
  const auth = requireAuth(db);
  const inviteTries = createLimiter({ db, name: 'convite', max: 5, windowMs: 15 * 60 * 1000, message: 'Muitas tentativas de código. Espere 15 minutos.' });

  // ---------- acesso de produtora ----------
  // POST /api/conta/produtora { codigo } → a dona do e-mail ativa o acesso com o código que recebeu da equipe
  router.post('/conta/produtora', auth, (req, res) => {
    inviteTries.check(req.user.id);
    try {
      claimInvite(db, req.user, req.body?.codigo);
    } catch (err) {
      inviteTries.hit(req.user.id);
      throw err;
    }
    db.save();
    res.json(publicUser(db, req.user));
  });

  // ---------- favoritos ----------
  router.get('/favoritos', auth, (req, res) => res.json(req.user.favorites ?? []));

  router.put('/favoritos/:id', auth, (req, res) => {
    if (!db.data.products.some((p) => p.id === req.params.id && p.active !== false)) throw new HttpError(404, 'Produto não encontrado.');
    req.user.favorites ??= [];
    if (!req.user.favorites.includes(req.params.id)) req.user.favorites.push(req.params.id);
    db.save();
    res.json(req.user.favorites);
  });

  router.delete('/favoritos/:id', auth, (req, res) => {
    req.user.favorites = (req.user.favorites ?? []).filter((id) => id !== req.params.id);
    db.save();
    res.json(req.user.favorites);
  });

  // ---------- endereços ----------
  const list = (user) => (user.addresses ??= []);
  const find = (user, id) => {
    const address = list(user).find((a) => a.id === id);
    if (!address) throw new HttpError(404, 'Endereço não encontrado.');
    return address;
  };
  /** Garante exatamente um endereço principal (se houver algum). */
  const fixMain = (user, mainId) => {
    const all = list(user);
    const target = mainId ?? all.find((a) => a.principal)?.id ?? all[0]?.id;
    all.forEach((a) => { a.principal = a.id === target; });
  };

  router.get('/enderecos', auth, (req, res) => res.json(list(req.user)));

  router.post('/enderecos', auth, (req, res) => {
    if (list(req.user).length >= MAX_ADDRESSES) throw new HttpError(400, `Você pode guardar até ${MAX_ADDRESSES} endereços.`);
    const address = { id: randomUUID(), ...readAddress(req.body), principal: false };
    list(req.user).push(address);
    fixMain(req.user, req.body?.principal ? address.id : undefined);
    db.save();
    res.status(201).json(list(req.user));
  });

  router.put('/enderecos/:id', auth, (req, res) => {
    const address = find(req.user, req.params.id);
    Object.assign(address, readAddress(req.body));
    fixMain(req.user, req.body?.principal ? address.id : undefined);
    db.save();
    res.json(list(req.user));
  });

  // Só marca como principal, sem mexer nos campos.
  router.post('/enderecos/:id/principal', auth, (req, res) => {
    fixMain(req.user, find(req.user, req.params.id).id);
    db.save();
    res.json(list(req.user));
  });

  router.delete('/enderecos/:id', auth, (req, res) => {
    find(req.user, req.params.id);
    req.user.addresses = list(req.user).filter((a) => a.id !== req.params.id);
    fixMain(req.user);
    db.save();
    res.json(req.user.addresses);
  });

  return router;
}
