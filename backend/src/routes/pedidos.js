import { Router } from 'express';
import { HttpError } from '../errors.js';
import { requireAuth } from '../auth.js';
import { SHIPPING } from '../data/seed.js';
import { toCustomerOrder as toPublicOrder } from '../orders.js';
import { applyCoupon } from '../coupons.js';

export default function pedidosRouter(db) {
  const router = Router();
  router.use(requireAuth(db));

  router.get('/', (req, res) => {
    const mine = db.data.orders
      .filter((o) => o.userId === req.user.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    res.json(mine.map(toPublicOrder));
  });

  router.get('/:codigo', (req, res) => {
    const order = db.data.orders.find((o) => o.code === req.params.codigo && o.userId === req.user.id);
    if (!order) throw new HttpError(404, 'Pedido não encontrado.');
    res.json(toPublicOrder(order));
  });

  // POST /api/pedidos { itens: [{ id, qtd }], entrega: 'entrega' | 'retirada', enderecoId? }
  // Para entrega, enderecoId é um dos endereços do usuário (GET /api/enderecos).
  // Os preços vêm do servidor, nunca do navegador.
  router.post('/', (req, res) => {
    const { itens, entrega } = req.body ?? {};
    if (!Array.isArray(itens) || itens.length === 0) throw new HttpError(400, 'O carrinho está vazio.');
    if (!SHIPPING[entrega]) throw new HttpError(400, 'Escolha entrega ou retirada.');

    let address = null;
    if (entrega === 'entrega') {
      const { enderecoId } = req.body;
      address = (req.user.addresses ?? []).find((a) => a.id === enderecoId);
      if (!address) throw new HttpError(400, 'Escolha um endereço para a entrega.');
    }

    const lines = itens.map(({ id, qtd }) => {
      const product = db.data.products.find((p) => p.id === id);
      if (!product) throw new HttpError(400, `Produto ${id} não existe.`);
      if (product.active === false) throw new HttpError(409, `${product.name} não está mais à venda.`);
      if (!Number.isInteger(qtd) || qtd < 1 || qtd > 99) throw new HttpError(400, `Quantidade inválida para ${product.name}.`);
      if (product.stock < qtd) throw new HttpError(409, `Só temos ${product.stock} de ${product.name}.`);
      return { product, qtd };
    });

    const subtotal = lines.reduce((sum, l) => sum + l.product.price * l.qtd, 0);
    const shipping = SHIPPING[entrega].price;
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
      delivery: entrega,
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
