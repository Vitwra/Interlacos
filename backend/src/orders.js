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

/** Pedido como o cliente vê. */
export function toCustomerOrder(order) {
  ensureMakerStatus(order);
  const { userId, ...rest } = order;
  return { ...rest, statusLabel: STATUS[order.status] };
}
