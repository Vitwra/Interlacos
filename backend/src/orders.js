// Regras de pedido usadas pelo cliente e pela produtora.

// 1 recebido · 2 em preparo · 3 a caminho · 4 entregue · 0 cancelado (ou recusado)
export const STATUS = { 0: 'Cancelado', 1: 'Recebido', 2: 'Em preparo', 3: 'A caminho', 4: 'Entregue' };
export const isStep = (n) => Number.isInteger(n) && n >= 1 && n <= 4;

/**
 * Cada produtora do pedido tem o próprio andamento (makerStatus).
 * O andamento do pedido é o da produtora mais atrasada.
 * Pedidos antigos, sem makerStatus, ganham um a partir do status geral.
 */
export function ensureMakerStatus(order) {
  if (!order.makerStatus) {
    const makers = [...new Set(order.items.map((i) => i.maker))];
    order.makerStatus = Object.fromEntries(makers.map((m) => [m, order.status ?? 1]));
  }
  // partes canceladas (0) não seguram o andamento; tudo cancelado → 0
  const active = Object.values(order.makerStatus).filter((s) => s > 0);
  order.status = active.length ? Math.min(...active) : 0;
  return order;
}

/**
 * Cancela a parte de uma produtora: devolve o estoque e guarda quem cancelou e por quê.
 * tipo: 'recusado' quando a produtora recusa antes de começar; senão 'cancelado'.
 */
export function cancelMakerPart(db, order, maker, { por, motivo = null }) {
  ensureMakerStatus(order);
  const before = order.makerStatus[maker];
  for (const item of order.items.filter((i) => i.maker === maker)) {
    const product = db.data.products.find((p) => p.id === item.id);
    if (product) product.stock += item.qtd;
  }
  order.makerStatus[maker] = 0;
  order.makerCanceled ??= {};
  order.makerCanceled[maker] = {
    por, motivo, em: new Date().toISOString(),
    tipo: por === 'produtora' && before === 1 ? 'recusado' : 'cancelado',
  };
  ensureMakerStatus(order);
}

/**
 * Quanto o cliente paga a cada produtora (o pagamento é feito direto com elas).
 * O desconto do cupom é dividido na proporção do valor dos itens de cada uma;
 * a conta é feita em centavos e a sobra do arredondamento fica com a última.
 * A taxa de entrega é da produtora que entrega e entra no valor dela.
 * @returns {Record<string, { itens: number, desconto: number, entrega: number, valor: number }>}
 */
export function makerShares(order) {
  const cents = (n) => Math.round(n * 100);
  const makers = [...new Set(order.items.map((i) => i.maker))];
  const itemCents = Object.fromEntries(makers.map((m) => [
    m, order.items.filter((i) => i.maker === m).reduce((sum, i) => sum + cents(i.price) * i.qtd, 0),
  ]));
  const totalItems = Object.values(itemCents).reduce((a, b) => a + b, 0);
  const totalDiscount = cents(order.discount ?? 0);

  let given = 0;
  return Object.fromEntries(makers.map((m, idx) => {
    const share = idx === makers.length - 1
      ? totalDiscount - given
      : Math.floor((totalDiscount * itemCents[m]) / (totalItems || 1));
    given += share;
    const fee = cents(order.fulfillment?.[m]?.taxa ?? 0);
    return [m, { itens: itemCents[m] / 100, desconto: share / 100, entrega: fee / 100, valor: (itemCents[m] - share + fee) / 100 }];
  }));
}

/** Pagamento registrado por cada produtora: { [produtora]: { pago, em } }. */
export function paymentsOf(order) {
  order.makerPaid ??= {};
  return Object.fromEntries(Object.keys(makerShares(order)).map((m) => [
    m, { pago: !!order.makerPaid[m]?.pago, em: order.makerPaid[m]?.em ?? null },
  ]));
}

/** Pedido como o cliente vê. */
export function toCustomerOrder(order) {
  ensureMakerStatus(order);
  const { userId, makerPaid, makerCanceled = {}, reviews = {}, ...rest } = order;
  const shares = makerShares(order);
  const payments = paymentsOf(order);
  const porProdutora = Object.fromEntries(Object.keys(shares).map((m) => [m, {
    ...shares[m], ...payments[m],
    cancelado: makerCanceled[m] ?? null,
    avaliacao: reviews[m] ?? null,
  }]));
  const ativas = Object.entries(porProdutora).filter(([, p]) => !p.cancelado);
  return {
    ...rest,
    statusLabel: STATUS[order.status],
    porProdutora,
    aPagar: Math.round(ativas.reduce((sum, [, p]) => sum + p.valor, 0) * 100) / 100, // sem as partes canceladas
    pago: ativas.length > 0 && ativas.every(([, p]) => p.pago),
  };
}

/** O pedido como a produtora vê: só os itens dela e o contato de quem comprou. */
export function toMakerOrder(db, order, maker) {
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
