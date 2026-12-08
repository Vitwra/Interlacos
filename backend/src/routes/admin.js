// Administração (/api/admin): contas de produtora e cupons. Tudo aqui exige conta de administração.
import { Router } from 'express';
import { HttpError } from '../errors.js';
import { requireAuth, requireAdmin } from '../auth.js';
import { readCoupon, normalizeCode } from '../coupons.js';
import { makerProfile, readDelivery } from '../makers.js';
import { readEmail, readText, cleanEmail, hasKey } from '../validate.js';
import { accessStatus, issueInvite, revokeMakerAccess } from '../makerAccounts.js';
import { listResets, issueResetCode } from '../passwordReset.js';

export default function adminRouter(db) {
  const admin = Router();
  admin.use(requireAuth(db), requireAdmin(db));

  // Produtoras: as do .env (fixas) e as cadastradas aqui
  admin.get('/produtoras', (_req, res) => {
    const accountOf = (email) => db.data.users.some((u) => u.email === email);
    const fromEnv = Object.entries(db.envMakers).map(([email, maker]) => ({ email, maker, origem: 'env', acesso: 'ativa' }));
    // o hash do convite não sai daqui; só a situação e até quando o código vale
    const fromSite = db.data.makerAccounts.map(({ convite, ...m }) => ({ ...m, origem: 'site', acesso: accessStatus({ ...m, convite }), conviteExpiraEm: convite ? new Date(convite.expiraEm).toISOString() : null }));
    const list = [...fromEnv, ...fromSite].map((m) => ({
      ...m,
      fazEntrega: makerProfile(db, m.maker).fazEntrega,
      taxaEntrega: makerProfile(db, m.maker).taxaEntrega,
      locais: makerProfile(db, m.maker).pontos.length,
      temConta: accountOf(m.email),
      produtos: db.data.products.filter((p) => p.maker === m.maker).length,
    }));
    // nomes que já aparecem nos produtos, para sugerir no formulário
    const nomes = [...new Set(db.data.products.map((p) => p.maker))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    res.json({ produtoras: list, nomes });
  });

  admin.post('/produtoras', (req, res) => {
    const email = readEmail(req.body?.email);
    const maker = readText(req.body?.maker, 'o nome da produtora', { min: 2, max: 60, tooShort: 'O nome da produtora precisa ter de 2 a 60 letras.' });
    if (hasKey(db.envMakers, email) || db.data.makerAccounts.some((m) => m.email === email)) throw new HttpError(409, 'Esse e-mail já é de uma produtora.');
    // { fazEntrega, taxaEntrega, areaEntrega } opcionais: definem como ela entrega
    const delivery = req.body.fazEntrega !== undefined ? readDelivery(req.body) : null;
    const account = { email, maker, criadoEm: new Date().toISOString(), ativadaEm: null };
    const codigo = issueInvite(account); // a produtora digita esse código na conta dela para ativar
    db.data.makerAccounts.push(account);
    const profile = makerProfile(db, maker);
    if (delivery) Object.assign(profile, delivery);
    db.save();
    res.status(201).json({ email, maker, origem: 'site', acesso: 'aguardando', codigo, fazEntrega: profile.fazEntrega, taxaEntrega: profile.taxaEntrega });
  });

  // POST /api/admin/produtoras/:email/convite → novo código (o anterior deixa de valer)
  admin.post('/produtoras/:email/convite', (req, res) => {
    const account = db.data.makerAccounts.find((m) => m.email === cleanEmail(req.params.email));
    if (!account) throw new HttpError(404, 'Produtora não encontrada.');
    const codigo = issueInvite(account);
    db.save();
    res.json({ email: account.email, maker: account.maker, acesso: 'aguardando', codigo });
  });

  admin.delete('/produtoras/:email', (req, res) => {
    const email = cleanEmail(req.params.email);
    if (hasKey(db.envMakers, email)) throw new HttpError(409, 'Essa produtora está no arquivo .env do servidor; tire de lá.');
    if (!revokeMakerAccess(db, email)) throw new HttpError(404, 'Produtora não encontrada.');
    db.save();
    res.status(204).end(); // a conta continua existindo, só perde o acesso de produtora
  });

  // Recuperação de senha: a equipe confirma a identidade (telefone da conta) e gera o código
  admin.get('/recuperacoes', (_req, res) => res.json(listResets(db)));
  admin.post('/recuperacoes/:id/codigo', (req, res) => {
    const result = issueResetCode(db, req.params.id);
    db.save();
    res.json(result);
  });

  // Cupons
  admin.get('/cupons', (_req, res) => res.json(db.data.coupons));

  admin.post('/cupons', (req, res) => {
    const coupon = readCoupon(req.body);
    if (db.data.coupons.some((c) => c.codigo === coupon.codigo)) throw new HttpError(409, 'Já existe um cupom com esse código.');
    const full = { ...coupon, usos: 0, criadoEm: new Date().toISOString() };
    db.data.coupons.push(full);
    db.save();
    res.status(201).json(full);
  });

  admin.put('/cupons/:codigo', (req, res) => {
    const coupon = db.data.coupons.find((c) => c.codigo === normalizeCode(req.params.codigo));
    if (!coupon) throw new HttpError(404, 'Cupom não encontrado.');
    Object.assign(coupon, readCoupon({ ...req.body, tipoAtual: coupon.tipo }, { partial: true }));
    db.save();
    res.json(coupon);
  });

  admin.delete('/cupons/:codigo', (req, res) => {
    const before = db.data.coupons.length;
    db.data.coupons = db.data.coupons.filter((c) => c.codigo !== normalizeCode(req.params.codigo));
    if (db.data.coupons.length === before) throw new HttpError(404, 'Cupom não encontrado.');
    db.save();
    res.status(204).end(); // pedidos antigos guardam o código e o desconto que usaram
  });

  return admin;
}
