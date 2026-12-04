// Área da produtora: pedidos que têm produtos dela e o andamento de cada um.
import { Router } from 'express';
import { HttpError } from '../errors.js';
import { requireAuth, requireMaker } from '../auth.js';
import { STATUS, ensureMakerStatus } from '../orders.js';

/** O pedido como a produtora vê: só os itens dela e o contato de quem comprou. */
function toMakerOrder(db, order, maker) {
  ensureMakerStatus(order);
  const items = order.items.filter((i) => i.maker === maker);
  const customer = db.data.users.find((u) => u.id === order.userId);
  const status = order.makerStatus[maker];
  return {
    code: order.code,
    createdAt: order.createdAt,
    delivery: order.delivery,
    address: order.address ?? null,
    items,
    subtotal: items.reduce((sum, i) => sum + i.price * i.qtd, 0),
    status,
    statusLabel: STATUS[status],
    otherMakers: Object.keys(order.makerStatus).filter((m) => m !== maker),
    customer: customer ? { name: customer.name, email: customer.email, phone: customer.phone } : null,
  };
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

  // PATCH /api/produtora/pedidos/:codigo { status: 1..4 }
  // O código tem "#": no navegador use encodeURIComponent('#1001').
  router.patch('/pedidos/:codigo', (req, res) => {
    const order = db.data.orders.find((o) => o.code === req.params.codigo && o.items.some((i) => i.maker === req.maker));
    if (!order) throw new HttpError(404, 'Pedido não encontrado.');

    const { status } = req.body ?? {};
    if (!STATUS[status]) throw new HttpError(400, 'Andamento inválido.');

    ensureMakerStatus(order);
    order.makerStatus[req.maker] = status;
    ensureMakerStatus(order); // recalcula o geral
    db.save();
    res.json(toMakerOrder(db, order, req.maker));
  });

  return router;
}
