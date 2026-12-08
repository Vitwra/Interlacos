import { Router } from 'express';
import { HttpError } from '../errors.js';
import { requireAuth } from '../auth.js';
import { makerProfile } from '../makers.js';
import { fairsOf, fairSnapshot, acceptsOrders, MIN_NOTICE_HOURS } from '../fairs.js';
import { rawPhoto, checkPhoto } from '../uploads.js';
import { toCustomerOrder as toPublicOrder, ensureMakerStatus, cancelMakerPart } from '../orders.js';
import { readReview } from '../reviews.js';
import { applyCoupon } from '../coupons.js';
import { hasKey, ownValue } from '../validate.js';

export default function pedidosRouter(db) {
  const router = Router();
  router.use(requireAuth(db));

  router.get('/', (req, res) => {
    const mine = db.data.orders
      .filter((o) => o.userId === req.user.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    res.json(mine.map(toPublicOrder));
  });

  const findMine = (req) => {
    const order = db.data.orders.find((o) => o.code === req.params.codigo && o.userId === req.user.id);
    if (!order) throw new HttpError(404, 'Pedido não encontrado.');
    return ensureMakerStatus(order);
  };

  router.get('/:codigo', (req, res) => res.json(toPublicOrder(findMine(req))));

  // Nome de produtora vindo do cliente: só vale se for uma das produtoras do pedido.
  // (hasKey barra "__proto__", "constructor"… que de outro modo pareceriam existir.)
  const makerIn = (order, maker) => {
    if (!hasKey(order.makerStatus, maker)) throw new HttpError(400, 'Essa produtora não está neste pedido.');
    return maker;
  };
  const reviewOf = (order, maker) => {
    const review = ownValue(order.reviews, maker);
    if (!review) throw new HttpError(404, 'Avaliação não encontrada.');
    return review;
  };

  // POST /api/pedidos/:codigo/cancelar { produtora?, motivo? }
  // O cliente cancela enquanto a produtora não começou o preparo (andamento "Recebido").
  // Sem produtora: cancela o pedido todo (todas precisam estar em "Recebido").
  router.post('/:codigo/cancelar', (req, res) => {
    const order = findMine(req);
    const { produtora } = req.body ?? {};
    const motivo = typeof req.body?.motivo === 'string' ? req.body.motivo.trim().slice(0, 200) || null : null;
    const targets = produtora
      ? [makerIn(order, produtora)]
      : Object.keys(order.makerStatus).filter((m) => order.makerStatus[m] > 0);
    if (targets.length === 0) throw new HttpError(409, 'Este pedido já foi cancelado.');
    for (const m of targets) {
      const st = order.makerStatus[m];
      if (st === 0) throw new HttpError(409, `A parte de ${m} já foi cancelada.`);
      if (st > 1) throw new HttpError(409, `${m} já começou a preparar. Para cancelar, fale com ela pela página de Ajuda.`);
    }
    targets.forEach((m) => cancelMakerPart(db, order, m, { por: 'cliente', motivo }));
    db.save();
    res.json(toPublicOrder(order));
  });

  // PUT /api/pedidos/:codigo/avaliacao { produtora, nota, aspectos, recomenda, conselho? }
  // Só depois que a parte da produtora foi entregue. Pode ser editada depois.
  router.put('/:codigo/avaliacao', (req, res) => {
    const order = findMine(req);
    const maker = makerIn(order, req.body?.produtora);
    if (order.makerStatus[maker] !== 4) throw new HttpError(409, 'Você poderá avaliar quando receber os itens.');
    order.reviews ??= {};
    const now = new Date().toISOString();
    const foto = order.reviews[maker]?.foto;
    order.reviews[maker] = { ...readReview(req.body), em: order.reviews[maker]?.em ?? now, editadaEm: order.reviews[maker] ? now : null, ...(foto ? { foto } : {}) };
    db.save();
    res.json(toPublicOrder(order));
  });

  // PUT /api/pedidos/:codigo/avaliacao/foto?produtora=… (corpo: a foto) → foto do produto recebido, opcional.
  // Vai junto com a avaliação: a produtora e o cliente veem.
  router.put('/:codigo/avaliacao/foto', rawPhoto(), (req, res) => {
    const order = findMine(req);
    const maker = makerIn(order, req.query.produtora);
    const review = ownValue(order.reviews, maker);
    if (!review) throw new HttpError(409, 'Envie a avaliação antes da foto.');
    const ext = checkPhoto(req);
    const old = review.foto;
    review.foto = db.photos.save(`av-${order.code.slice(1)}`, req.body, ext);
    db.save();
    db.photos.remove(old);
    res.json(toPublicOrder(order));
  });

  router.delete('/:codigo/avaliacao/foto', (req, res) => {
    const order = findMine(req);
    const review = reviewOf(order, req.query.produtora);
    db.photos.remove(review.foto);
    delete review.foto;
    db.save();
    res.json(toPublicOrder(order));
  });

  // POST /api/pedidos
  // {
  //   itens: [{ id, qtd }],
  //   recebimento: { "<produtora>": { tipo: 'entrega' } | { tipo: 'retirada', pontoId } | { tipo: 'feira', feiraId } },
  //   enderecoId?,  // obrigatório se alguma produtora for entregar (GET /api/enderecos)
  //   cupom?
  // }
  // Cada produtora do pedido precisa de uma escolha. Os preços e taxas vêm do servidor.
  router.post('/', (req, res) => {
    const { itens, recebimento } = req.body ?? {};
    if (!Array.isArray(itens) || itens.length === 0) throw new HttpError(400, 'O carrinho está vazio.');

    // o mesmo produto em duas linhas vira uma só, para conferir o estoque pela soma
    const merged = new Map();
    for (const item of itens) {
      const { id, qtd } = item ?? {};
      if (!Number.isInteger(qtd)) throw new HttpError(400, 'Quantidade inválida.');
      merged.set(id, (merged.get(id) ?? 0) + qtd);
    }
    const lines = [...merged].map(([id, qtd]) => {
      const product = db.data.products.find((p) => p.id === id);
      if (!product) throw new HttpError(400, `Produto ${id} não existe.`);
      if (product.active === false) throw new HttpError(409, `${product.name} não está mais à venda.`);
      if (!Number.isInteger(qtd) || qtd < 1 || qtd > 99) throw new HttpError(400, `Quantidade inválida para ${product.name}.`);
      if (product.stock < qtd) throw new HttpError(409, `Só temos ${product.stock} de ${product.name}.`);
      return { product, qtd };
    });

    // Como receber de cada produtora. Guarda uma cópia do local e da taxa.
    if (!recebimento || typeof recebimento !== 'object') throw new HttpError(400, 'Escolha como receber de cada produtora.');
    const makers = [...new Set(lines.map((l) => l.product.maker))];
    const fulfillment = Object.fromEntries(makers.map((maker) => {
      const choice = ownValue(recebimento, maker);
      const profile = makerProfile(db, maker);
      if (choice?.tipo === 'entrega') {
        if (!profile.fazEntrega) throw new HttpError(400, `${maker} não faz entrega. Escolha um local de retirada.`);
        return [maker, { tipo: 'entrega', taxa: profile.taxaEntrega, area: profile.areaEntrega }];
      }
      if (choice?.tipo === 'retirada') {
        const ponto = profile.pontos.find((p) => p.id === choice.pontoId);
        if (!ponto) throw new HttpError(400, `Escolha onde retirar os itens de ${maker}.`);
        return [maker, { tipo: 'retirada', taxa: 0, ponto: { ...ponto } }];
      }
      if (choice?.tipo === 'feira') {
        const fair = fairsOf(db, maker).find((f) => f.id === choice.feiraId);
        if (!fair) throw new HttpError(400, `${maker} não estará nessa feira (ou ela já passou). Escolha outra opção.`);
        if (!acceptsOrders(fair)) throw new HttpError(400, `${fair.nome} começa em menos de ${MIN_NOTICE_HOURS} horas: não dá tempo de ${maker} preparar. Escolha a próxima data ou outra opção.`);
        return [maker, { tipo: 'feira', taxa: 0, feira: fairSnapshot(fair) }];
      }
      throw new HttpError(400, `Escolha como receber os itens de ${maker}.`);
    }));

    const anyDelivery = Object.values(fulfillment).some((f) => f.tipo === 'entrega');
    let address = null;
    if (anyDelivery) {
      address = (req.user.addresses ?? []).find((a) => a.id === req.body.enderecoId);
      if (!address) throw new HttpError(400, 'Escolha um endereço para a entrega.');
    }

    const subtotal = lines.reduce((sum, l) => sum + l.product.price * l.qtd, 0);
    const shipping = Object.values(fulfillment).reduce((sum, f) => sum + f.taxa, 0);
    // cupom: confere de novo aqui; o desconto da prévia no carrinho não vale nada sozinho
    const cupom = req.body.cupom ? applyCoupon(db, req.body.cupom, subtotal) : null;
    const discount = cupom?.desconto ?? 0;

    lines.forEach((l) => { l.product.stock -= l.qtd; });
    if (cupom) cupom.coupon.usos += 1;

    const order = {
      code: `#${1000 + db.data.orders.length + 1}`,
      userId: req.user.id,
      items: lines.map(({ product, qtd }) => ({
        id: product.id, name: product.name, maker: product.maker, price: product.price, qtd,
      })),
      fulfillment, // por produtora: entrega (com taxa) ou retirada (com o local)
      delivery: anyDelivery ? 'entrega' : 'retirada', // resumo
      address, // cópia: se o endereço mudar depois, o pedido guarda o original
      subtotal,
      shipping,
      coupon: cupom ? { codigo: cupom.coupon.codigo, desconto: discount } : null,
      discount,
      total: Math.round((subtotal - discount + shipping) * 100) / 100,
      status: 1,
      makerStatus: Object.fromEntries(lines.map((l) => [l.product.maker, 1])),
      createdAt: new Date().toISOString(),
    };
    db.data.orders.push(order);
    db.save();

    res.status(201).json(toPublicOrder(order));
  });

  return router;
}
