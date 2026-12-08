// Área da produtora (/api/produtora): pedidos com itens dela, perfil, produtos e vendas fora do site.
// As regras ficam nos módulos de domínio (orders, products, makers); aqui só a parte HTTP.
import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { PRODUCT_COLORS } from '../data/seed.js';
import { toPublicProduct, readProduct, DEFAULT_KIND } from '../products.js';
import { rawPhoto, checkPhoto } from '../uploads.js';
import { HttpError } from '../errors.js';
import { requireAuth, requireMaker } from '../auth.js';
import { STATUS, isStep, ensureMakerStatus, cancelMakerPart, toMakerOrder } from '../orders.js';
import { reviewsOf, reviewSummary } from '../reviews.js';
import { upcomingFairs, fairSnapshot, today } from '../fairs.js';
import { makerProfile, ownMaker, readProfile } from '../makers.js';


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

    if (status !== undefined && status !== current) {
      // anda uma etapa por vez; voltar uma etapa corrige um clique errado
      if (Math.abs(status - current) !== 1) throw new HttpError(409, `O pedido está em "${STATUS[current]}": avance ou volte uma etapa por vez.`);
      if (current === 4 && order.reviews?.[req.maker]) throw new HttpError(409, 'O cliente já avaliou esta entrega; ela não pode voltar de etapa.');
      if (current === 4 && order.makerPaid?.[req.maker]?.pago) throw new HttpError(409, 'Desfaça o registro de pagamento antes de voltar a etapa.');
    }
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
  router.get('/perfil', (req, res) => res.json(ownMaker(makerProfile(db, req.maker))));

  // PUT /api/produtora/perfil/foto (corpo: a foto) · DELETE tira
  router.put('/perfil/foto', rawPhoto(), (req, res) => {
    const profile = makerProfile(db, req.maker);
    const ext = checkPhoto(req);
    const old = profile.foto;
    profile.foto = db.photos.save('perfil', req.body, ext);
    db.save();
    db.photos.remove(old);
    res.json(ownMaker(profile));
  });
  router.delete('/perfil/foto', (req, res) => {
    const profile = makerProfile(db, req.maker);
    db.photos.remove(profile.foto);
    delete profile.foto;
    db.save();
    res.json(ownMaker(profile));
  });

  // PUT /api/produtora/perfil { nota, fazEntrega, taxaEntrega, areaEntrega, pontos: [{ id?, tipo, nome, endereco, quando }] }
  router.put('/perfil', (req, res) => {
    const profile = makerProfile(db, req.maker);
    Object.assign(profile, readProfile(db, req.body, profile));
    db.save();
    res.json(ownMaker(profile));
  });

  // ---------- produtos da produtora ----------
  const mine = (req) => db.data.products.filter((p) => p.maker === req.maker);
  const findMine = (req) => {
    const product = mine(req).find((p) => p.id === req.params.id);
    if (!product) throw new HttpError(404, 'Produto não encontrado.');
    return product;
  };

  /**
   * Produto como a produtora vê. `stock` é o que sobra reservado para o site (o que ainda pode ser vendido
   * lá ou levado para a feira). As unidades de pedidos em andamento já saíram do `stock` e ficam guardadas
   * para os clientes (`guardadoPedidos`).
   */
  const toMakerProduct = (product) => {
    let guardado = 0;
    let vendidoSite = 0;
    for (const order of db.data.orders) {
      if (order.makerCanceled?.[product.maker]) continue;
      const step = ensureMakerStatus(order).makerStatus[product.maker];
      for (const item of order.items) {
        if (item.id !== product.id) continue;
        if (step === 4) vendidoSite += item.qtd;
        else if (step >= 1) guardado += item.qtd;
      }
    }
    const vendidoFora = db.data.sales.filter((s) => s.productId === product.id).reduce((sum, s) => sum + s.qtd, 0);
    return { ...toPublicProduct(product), guardadoPedidos: guardado, vendidoSite, vendidoFora };
  };

  // GET /api/produtora/produtos → todos os dela, inclusive pausados, com o resumo do estoque
  router.get('/produtos', (req, res) => {
    res.json(mine(req).map(toMakerProduct));
  });

  // ---------- vendas fora do site (feira, evento, na porta de casa) ----------
  // A produtora reserva uma quantidade para o site. O que não vendeu por lá ela pode vender na feira:
  // registra aqui e a reserva do site diminui, para ninguém comprar on-line uma peça que já foi vendida.
  // GET /api/produtora/vendas → mais novas primeiro
  router.get('/vendas', (req, res) => {
    res.json(db.data.sales.filter((s) => s.maker === req.maker).sort((a, b) => b.em.localeCompare(a.em)));
  });

  // POST /api/produtora/produtos/:id/venda-fora { qtd, feiraId? }
  router.post('/produtos/:id/venda-fora', (req, res) => {
    const product = findMine(req);
    const qtd = Number(req.body?.qtd);
    if (!Number.isInteger(qtd) || qtd < 1 || qtd > 999) throw new HttpError(400, 'Informe quantas unidades vendeu (número inteiro).');
    if (product.stock === 0) throw new HttpError(409, `${product.name} já está esgotado no site. As unidades de pedidos feitos estão guardadas para os clientes.`);
    if (qtd > product.stock) {
      throw new HttpError(409, `Sobraram só ${product.stock} de ${product.name} na reserva do site. As unidades de pedidos feitos estão guardadas para os clientes.`);
    }
    let feira = null;
    if (req.body?.feiraId) {
      // só feiras de que ela participa, de hoje ou dos últimos 7 dias (registro feito depois da feira)
      const limite = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10);
      const fair = upcomingFairs(db, { includePast: true })
        .find((f) => f.id === req.body.feiraId && f.produtoras.includes(req.maker) && f.data >= limite && f.data <= today());
      if (!fair) throw new HttpError(400, 'Escolha uma feira de hoje ou dos últimos dias de que você participou.');
      feira = fairSnapshot(fair);
    }
    product.stock -= qtd;
    const sale = {
      id: `vd-${randomUUID().slice(0, 8)}`, maker: req.maker, productId: product.id, produto: product.name,
      qtd, preco: product.price, feira, em: new Date().toISOString(),
    };
    db.data.sales.push(sale);
    db.save();
    res.status(201).json({ venda: sale, produto: toMakerProduct(product) });
  });

  // DELETE /api/produtora/vendas/:id → desfaz um registro errado e devolve as unidades para o site
  router.delete('/vendas/:id', (req, res) => {
    const idx = db.data.sales.findIndex((s) => s.id === req.params.id && s.maker === req.maker);
    if (idx < 0) throw new HttpError(404, 'Venda não encontrada.');
    const [sale] = db.data.sales.splice(idx, 1);
    const product = db.data.products.find((p) => p.id === sale.productId);
    if (product) product.stock = Math.min(9999, product.stock + sale.qtd);
    db.save();
    res.json({ produto: product && product.maker === req.maker ? toMakerProduct(product) : null });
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
    res.status(201).json(toMakerProduct(product));
  });

  // PUT /api/produtora/produtos/:id/foto  (corpo: o arquivo, Content-Type image/jpeg|png|webp, até 2 MB)
  router.put(
    '/produtos/:id/foto',
    rawPhoto(),
    (req, res) => {
      const product = findMine(req);
      const ext = checkPhoto(req);

      const old = product.photo;
      product.photo = db.photos.save(product.id, req.body, ext);
      db.save();
      db.photos.remove(old);
      res.json(toMakerProduct(product));
    },
  );

  router.delete('/produtos/:id/foto', (req, res) => {
    const product = findMine(req);
    db.photos.remove(product.photo);
    delete product.photo;
    db.save();
    res.json(toMakerProduct(product));
  });

  // PUT /api/produtora/produtos/:id → troca só os campos enviados
  router.put('/produtos/:id', (req, res) => {
    const product = findMine(req);
    Object.assign(product, readProduct(req.body, { partial: true }));
    db.save();
    res.json(toMakerProduct(product));
  });

  return router;
}
