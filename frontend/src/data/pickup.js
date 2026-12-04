// Tipos de local de retirada (iguais aos do backend: src/makers.js).
export const PICKUP_TYPES = [
  { id: 'casa', label: 'Na casa da produtora' },
  { id: 'feira', label: 'Feira' },
  { id: 'evento', label: 'Evento' },
  { id: 'encontro', label: 'Encontro da comunidade' },
  { id: 'outro', label: 'Outro local' },
];
export const pickupLabel = (tipo) => PICKUP_TYPES.find((t) => t.id === tipo)?.label ?? 'Retirada';

/** Escolha padrão: o primeiro local de retirada; se não houver, a entrega. */
export function defaultChoice(maker) {
  if (maker?.pontos?.length) return { tipo: 'retirada', pontoId: maker.pontos[0].id };
  if (maker?.fazEntrega) return { tipo: 'entrega' };
  return null;
}

/** A escolha ainda vale para o perfil atual da produtora? */
export function validChoice(maker, choice) {
  if (!maker || !choice) return false;
  if (choice.tipo === 'entrega') return maker.fazEntrega;
  return maker.pontos.some((p) => p.id === choice.pontoId);
}
