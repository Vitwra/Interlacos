// Administração: contas de produtora e cupons.
import { Router } from 'express';
import { HttpError } from '../errors.js';
import { requireAuth, requireAdmin } from '../auth.js';
import { readCoupon, normalizeCode, describeCoupon, applyCoupon } from '../coupons.js';
import { makerProfile, readDelivery } from '../makers.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function adminRouter(db) {
  const router = Router();

  // ---------- público: conferir cupom no carrinho ----------
  // POST /api/cupons/validar { codigo, subtotal } → { codigo, desconto, descricao }
  // É só uma prévia: o desconto de verdade é calculado de novo ao criar o pedido.
  router.post('/cupons/validar', (req, res) => {
    const subtotal = Number(req.body?.subtotal);
    if (!Number.isFinite(subtotal) || subtotal < 0) throw new HttpError(400, 'Subtotal inválido.');
    const { coupon, desconto } = applyCoupon(db, req.body?.codigo, subtotal);
    res.json({ codigo: coupon.codigo, desconto, descricao: describeCoupon(coupon) });
  });

  // ---------- daqui para baixo, só administração ----------
  const admin = Router();
  admin.use(requireAuth(db), requireAdmin(db));

  // Produtoras: as do .env (fixas) e as cadastradas aqui
  admin.get('/produtoras', (_req, res) => {
    const accountOf = (email) => db.data.users.some((u) => u.email === email);
    const fromEnv = Object.entries(db.envMakers).map(([email, maker]) => ({ email, maker, origem: 'env' }));
    const fromSite = db.data.makerAccounts.map((m) => ({ ...m, origem: 'site' }));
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
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const maker = typeof req.body?.maker === 'string' ? req.body.maker.trim() : '';
    if (!EMAIL_RE.test(email)) throw new HttpError(400, 'E-mail inválido.');
    if (maker.length < 2 || maker.length > 60) throw new HttpError(400, 'O nome da produtora precisa ter de 2 a 60 letras.');
    if (db.makerOf(email)) throw new HttpError(409, 'Esse e-mail já é de uma produtora.');
    // { fazEntrega, taxaEntrega, areaEntrega } opcionais: definem como ela entrega
    const delivery = req.body.fazEntrega !== undefined ? readDelivery(req.body) : null;
    db.data.makerAccounts.push({ email, maker, criadoEm: new Date().toISOString() });
    const profile = makerProfile(db, maker);
    if (delivery) Object.assign(profile, delivery);
    db.save();
    res.status(201).json({ email, maker, origem: 'site', fazEntrega: profile.fazEntrega, taxaEntrega: profile.taxaEntrega });
  });

  admin.delete('/produtoras/:email', (req, res) => {
    const email = req.params.email.toLowerCase();
    if (db.envMakers[email]) throw new HttpError(409, 'Essa produtora está no arquivo .env do servidor; tire de lá.');
    const before = db.data.makerAccounts.length;
    db.data.makerAccounts = db.data.makerAccounts.filter((m) => m.email !== email);
    if (db.data.makerAccounts.length === before) throw new HttpError(404, 'Produtora não encontrada.');
    db.save();
    res.status(204).end(); // a conta continua existindo, só perde o acesso de produtora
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

  router.use('/admin', admin);
  return router;
}
