// Regras de pedido usadas pelo cliente e pela produtora.

// 1 recebido · 2 em preparo · 3 a caminho · 4 entregue
export const STATUS = { 1: 'Recebido', 2: 'Em preparo', 3: 'A caminho', 4: 'Entregue' };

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
  order.status = Math.min(...Object.values(order.makerStatus));
  return order;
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
  const { userId, makerPaid, ...rest } = order;
  const shares = makerShares(order);
  const payments = paymentsOf(order);
  const porProdutora = Object.fromEntries(Object.keys(shares).map((m) => [m, { ...shares[m], ...payments[m] }]));
  return {
    ...rest,
    statusLabel: STATUS[order.status],
    porProdutora,
    pago: Object.values(payments).every((p) => p.pago),
  };
}
