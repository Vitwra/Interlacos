// Locais fixos da produtora (iguais ao backend: src/makers.js).
export const PICKUP_TYPES = [
  { id: 'casa', label: 'Na casa da produtora' },
  { id: 'outro', label: 'Local escolhido pela produtora' },
];
export const pickupLabel = (tipo) => PICKUP_TYPES.find((t) => t.id === tipo)?.label ?? 'Local da produtora';

// Feiras e eventos (backend: src/fairs.js).
export const FAIR_TYPES = [
  { id: 'feira', label: 'Feira' },
  { id: 'evento', label: 'Evento' },
  { id: 'encontro', label: 'Encontro' },
];
export const fairLabel = (tipo) => FAIR_TYPES.find((t) => t.id === tipo)?.label ?? 'Feira';

const hour = (hhmm) => { const [h, m] = hhmm.split(':'); return m === '00' ? `${Number(h)}h` : `${Number(h)}h${m}`; };

/** "sáb., 05/12 · 7h às 12h" */
export function fairWhen({ data, inicio, fim }) {
  const d = new Date(`${data}T12:00:00`);
  const day = d.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' });
  return `${day} · ${hour(inicio)} às ${hour(fim)}`;
}

/** Escolha padrão: local fixo; senão a próxima feira; senão a entrega. */
export function defaultChoice(maker, fairs = []) {
  if (maker?.pontos?.length) return { tipo: 'retirada', pontoId: maker.pontos[0].id };
  if (fairs.length) return { tipo: 'feira', feiraId: fairs[0].id };
  if (maker?.fazEntrega) return { tipo: 'entrega' };
  return null;
}

/** A escolha ainda vale (a produtora pode ter mudado locais ou saído da feira)? */
export function validChoice(maker, fairs, choice) {
  if (!maker || !choice) return false;
  if (choice.tipo === 'entrega') return maker.fazEntrega;
  if (choice.tipo === 'feira') return fairs.some((f) => f.id === choice.feiraId);
  return maker.pontos.some((p) => p.id === choice.pontoId);
}

/** Texto curto de como o cliente recebe (pedido já feito: usa a cópia guardada). */
export function receiveText(f) {
  if (f.tipo === 'entrega') return 'A produtora entrega no seu endereço';
  if (f.tipo === 'feira') return `${fairLabel(f.feira.tipo)}: ${f.feira.nome} · ${fairWhen(f.feira)} · ${f.feira.endereco}`;
  return `${pickupLabel(f.ponto.tipo)}: ${f.ponto.nome} · ${f.ponto.endereco}${f.ponto.quando ? ` · ${f.ponto.quando}` : ''}`;
}
