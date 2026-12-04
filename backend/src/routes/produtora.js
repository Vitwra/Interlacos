// Área da produtora: pedidos que têm produtos dela e o andamento de cada um.
import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { CATEGORIES, PRODUCT_KINDS, PRODUCT_COLORS } from '../data/seed.js';
import express from 'express';
import { toPublicProduct } from './produtos.js';
import { MAX_PHOTO_BYTES, PHOTO_TYPES, sniffImage } from '../uploads.js';
import { HttpError } from '../errors.js';
import { requireAuth, requireMaker } from '../auth.js';
import { STATUS, isStep, ensureMakerStatus, makerShares, paymentsOf, cancelMakerPart } from '../orders.js';
import { reviewsOf, reviewSummary } from '../reviews.js';
import { makerProfile, publicMaker, readProfile } from '../makers.js';

/** O pedido como a produtora vê: só os itens dela e o contato de quem comprou. */
function toMakerOrder(db, order, maker) {
  ensureMakerStatus(order);
  const items = order.items.filter((i) => i.maker === maker);
  const customer = db.data.users.find((u) => u.id === order.userId);
  const status = order.makerStatus[maker];
  const share = makerShares(order)[maker];
  const payment = paymentsOf(order)[maker];
  return {
    code: order.code,
    createdAt: order.createdAt,
    // como esta produtora entrega este pedido (pedidos antigos: o resumo geral)
    recebimento: order.fulfillment?.[maker] ?? { tipo: order.delivery, taxa: 0 },
    address: (order.fulfillment?.[maker]?.tipo ?? order.delivery) === 'entrega' ? order.address ?? null : null,
    items,
    subtotal: items.reduce((sum, i) => sum + i.price * i.qtd, 0),
    desconto: share.desconto, // parte dela no cupom
    taxaEntrega: share.entrega,
    aReceber: share.valor,    // o que cobrar do cliente (itens − cupom + entrega)
    cupom: order.coupon?.codigo ?? null,
    pago: payment.pago,
    pagoEm: payment.em,
    status,
    statusLabel: STATUS[status],
    otherMakers: Object.keys(order.makerStatus).filter((m) => m !== maker),
    customer: customer ? { name: customer.name, email: customer.email, phone: customer.phone } : null,
    cancelado: order.makerCanceled?.[maker] ?? null,
    avaliacao: order.reviews?.[maker] ?? null,
  };
}

const DEFAULT_KIND = { bolsas: 'bag', roupas: 'scarf', itens: 'yarn', laticinios: 'cheese', quitandas: 'cookie', horti: 'carrot' };

/**
 * Valida os campos do formulário de produto.
 * partial: na edição, só o que veio no corpo é conferido e trocado.
 */
function readProduct(body = {}, { partial = false } = {}) {
  const out = {};
  const has = (field) => !partial || body[field] !== undefined;

  if (has('name')) {
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    if (name.length < 2 || name.length > 60) throw new HttpError(400, 'O nome precisa ter de 2 a 60 letras.');
    out.name = name;
  }
  if (has('desc')) {
    const desc = typeof body.desc === 'string' ? body.desc.trim() : '';
    if (desc.length > 80) throw new HttpError(400, 'A descrição pode ter até 80 letras.');
    out.desc = desc;
  }
  if (has('category')) {
    if (!CATEGORIES.some((c) => c.id === body.category)) throw new HttpError(400, 'Escolha uma categoria.');
    out.category = body.category;
  }
  if (has('price')) {
    const price = Number(body.price);
    if (!Number.isFinite(price) || price <= 0 || price > 10000) throw new HttpError(400, 'O preço precisa ser maior que zero (até R$ 10.000).');
    out.price = Math.round(price * 100) / 100;
  }
  if (has('stock')) {
    const stock = Number(body.stock);
    if (!Number.isInteger(stock) || stock < 0 || stock > 9999) throw new HttpError(400, 'O estoque precisa ser um número inteiro de 0 a 9999.');
    out.stock = stock;
  }
  if (body.perishable !== undefined || !partial) out.perishable = body.perishable === true;
  if (body.active !== undefined || !partial) out.active = body.active !== false;
  if (body.kind !== undefined) {
    if (!PRODUCT_KINDS.includes(body.kind)) throw new HttpError(400, 'Desenho inválido.');
    out.kind = body.kind;
  }
  if (body.bg !== undefined) {
    if (!PRODUCT_COLORS.includes(body.bg)) throw new HttpError(400, 'Cor inválida.');
    out.bg = body.bg;
  }
  return out;
}

export default function produtoraRouter(db) {
  const router = Router();
  router.use(requireAuth(db), requireMaker(db));

  // GET /api/produtora/pedidos → pedidos com itens da produtora, mais novos primeiro
  router.get('/pedidos', (req, res) => {
    const mine = db.data.orders
      .filter((o) => o.items.some((i) => i.maker === req.maker))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((o) => toMakerOrder(db, o, req.maker));
    res.json(mine);
  });

  // PATCH /api/produtora/pedidos/:codigo { status?: 1..4, pago?: true | false }
  //   ou { cancelar: true, motivo } → recusa (se ainda "Recebido") ou cancela; devolve o estoque
  // O código tem "#": no navegador use encodeURIComponent('#1001').
  router.patch('/pedidos/:codigo', (req, res) => {
    const order = db.data.orders.find((o) => o.code === req.params.codigo && o.items.some((i) => i.maker === req.maker));
    if (!order) throw new HttpError(404, 'Pedido não encontrado.');

    ensureMakerStatus(order);
    const current = order.makerStatus[req.maker];
    if (current === 0) throw new HttpError(409, 'Esta parte do pedido foi cancelada.');

    if (req.body?.cancelar === true) {
      const motivo = typeof req.body.motivo === 'string' ? req.body.motivo.trim() : '';
      if (motivo.length < 3 || motivo.length > 200) throw new HttpError(400, 'Explique o motivo para o cliente (de 3 a 200 letras).');
      if (current === 4) throw new HttpError(409, 'Pedido já entregue não pode ser cancelado.');
      if (order.makerPaid?.[req.maker]?.pago) throw new HttpError(409, 'Você marcou que recebeu o pagamento. Devolva ao cliente e desfaça antes de cancelar.');
      cancelMakerPart(db, order, req.maker, { por: 'produtora', motivo });
      db.save();
      return res.json(toMakerOrder(db, order, req.maker));
    }

    const { status, pago } = req.body ?? {};
    if (status === undefined && pago === undefined) throw new HttpError(400, 'Nada para mudar.');
    if (status !== undefined && !isStep(status)) throw new HttpError(400, 'Andamento inválido.');
    if (pago !== undefined && typeof pago !== 'boolean') throw new HttpError(400, 'Pagamento inválido.');

    ensureMakerStatus(order);
    if (status !== undefined) order.makerStatus[req.maker] = status;
    if (pago !== undefined) {
      order.makerPaid ??= {};
      order.makerPaid[req.maker] = pago ? { pago: true, em: new Date().toISOString() } : { pago: false, em: null };
    }
    ensureMakerStatus(order); // recalcula o geral
    db.save();
    res.json(toMakerOrder(db, order, req.maker));
  });

  // GET /api/produtora/avaliacoes → resumo (médias e recomendação) e recados dos clientes
  router.get('/avaliacoes', (req, res) => {
    const list = reviewsOf(db, req.maker);
    const firstName = (id) => db.data.users.find((u) => u.id === id)?.name.split(' ')[0] ?? 'Cliente';
    res.json({
      resumo: reviewSummary(list),
      avaliacoes: list.map(({ userId, ...r }) => ({ ...r, cliente: firstName(userId) })),
    });
  });

  // ---------- entrega e retirada ----------
  router.get('/perfil', (req, res) => res.json(publicMaker(makerProfile(db, req.maker))));

  // PUT /api/produtora/perfil { nota, fazEntrega, taxaEntrega, areaEntrega, pontos: [{ id?, tipo, nome, endereco, quando }] }
  router.put('/perfil', (req, res) => {
    const profile = makerProfile(db, req.maker);
    Object.assign(profile, readProfile(db, req.body, profile));
    db.save();
    res.json(publicMaker(profile));
  });

  // ---------- produtos da produtora ----------
  const mine = (req) => db.data.products.filter((p) => p.maker === req.maker);
  const findMine = (req) => {
    const product = mine(req).find((p) => p.id === req.params.id);
    if (!product) throw new HttpError(404, 'Produto não encontrado.');
    return product;
  };

  // GET /api/produtora/produtos → todos os dela, inclusive pausados
  router.get('/produtos', (req, res) => {
    res.json(mine(req).map(toPublicProduct));
  });

  // POST /api/produtora/produtos { name, desc, category, price, stock, perishable?, kind?, bg?, active? }
  router.post('/produtos', (req, res) => {
    const fields = readProduct(req.body);
    const product = {
      id: `p-${randomUUID().slice(0, 8)}`,
      kind: DEFAULT_KIND[fields.category],
      bg: PRODUCT_COLORS[0],
      ...fields,
      maker: req.maker,
      createdAt: new Date().toISOString(),
    };
    db.data.products.push(product);
    db.save();
    res.status(201).json(toPublicProduct(product));
  });

  // PUT /api/produtora/produtos/:id/foto  (corpo: o arquivo, Content-Type image/jpeg|png|webp, até 2 MB)
  router.put(
    '/produtos/:id/foto',
    express.raw({ type: () => true, limit: MAX_PHOTO_BYTES }),
    (req, res) => {
      const product = findMine(req);
      const type = (req.get('content-type') || '').split(';')[0].trim();
      if (!PHOTO_TYPES.includes(type)) throw new HttpError(415, 'Envie a foto em JPG, PNG ou WebP.');
      const ext = Buffer.isBuffer(req.body) ? sniffImage(req.body) : null;
      if (!ext) throw new HttpError(400, 'Esse arquivo não parece uma imagem JPG, PNG ou WebP.');

      const old = product.photo;
      product.photo = db.photos.save(product.id, req.body, ext);
      db.save();
      db.photos.remove(old);
      res.json(toPublicProduct(product));
    },
  );

  router.delete('/produtos/:id/foto', (req, res) => {
    const product = findMine(req);
    db.photos.remove(product.photo);
    delete product.photo;
    db.save();
    res.json(toPublicProduct(product));
  });

  // PUT /api/produtora/produtos/:id → troca só os campos enviados
  router.put('/produtos/:id', (req, res) => {
    const product = findMine(req);
    Object.assign(product, readProduct(req.body, { partial: true }));
    db.save();
    res.json(toPublicProduct(product));
  });

  return router;
}
