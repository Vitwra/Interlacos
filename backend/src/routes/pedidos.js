import { Router } from 'express';
import { HttpError } from '../errors.js';
import { requireAuth } from '../auth.js';
import { SHIPPING } from '../data/seed.js';

// status: 1 recebido · 2 em preparo · 3 a caminho · 4 entregue
export const STATUS = { 1: 'Recebido', 2: 'Em preparo', 3: 'A caminho', 4: 'Entregue' };

const toPublicOrder = (o) => ({ ...o, statusLabel: STATUS[o.status] });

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

  // POST /api/pedidos { itens: [{ id, qtd }], entrega: 'entrega' | 'retirada' }
  // Os preços vêm do servidor, nunca do navegador.
  router.post('/', (req, res) => {
    const { itens, entrega } = req.body ?? {};
    if (!Array.isArray(itens) || itens.length === 0) throw new HttpError(400, 'O carrinho está vazio.');
    if (!SHIPPING[entrega]) throw new HttpError(400, 'Escolha entrega ou retirada.');

    const lines = itens.map(({ id, qtd }) => {
      const product = db.data.products.find((p) => p.id === id);
      if (!product) throw new HttpError(400, `Produto ${id} não existe.`);
      if (!Number.isInteger(qtd) || qtd < 1 || qtd > 99) throw new HttpError(400, `Quantidade inválida para ${product.name}.`);
      if (product.stock < qtd) throw new HttpError(409, `Só temos ${product.stock} de ${product.name}.`);
      return { product, qtd };
    });

    const subtotal = lines.reduce((sum, l) => sum + l.product.price * l.qtd, 0);
    const shipping = SHIPPING[entrega].price;

    lines.forEach((l) => { l.product.stock -= l.qtd; });

    const order = {
      code: `#${1000 + db.data.orders.length + 1}`,
      userId: req.user.id,
      items: lines.map(({ product, qtd }) => ({
        id: product.id, name: product.name, maker: product.maker, price: product.price, qtd,
      })),
      delivery: entrega,
      subtotal,
      shipping,
      total: subtotal + shipping,
      status: 1,
      createdAt: new Date().toISOString(),
    };
    db.data.orders.push(order);
    db.save();

    res.status(201).json(toPublicOrder(order));
  });

  return router;
}
