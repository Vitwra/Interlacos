// Avaliação de satisfação: depois da entrega, o cliente avalia cada produtora do pedido.
// A nota média é pública; o recado (conselho) vai só para a produtora.
import { HttpError } from './errors.js';

export const ASPECTS = {
  produto: 'Qualidade do produto',
  descricao: 'Igual à descrição e à foto',
  atendimento: 'Atendimento e combinação',
  recebimento: 'Entrega ou retirada',
};

const stars = (v, label) => {
  if (!Number.isInteger(v) || v < 1 || v > 5) throw new HttpError(400, `Dê de 1 a 5 estrelas em "${label}".`);
  return v;
};

export function readReview(body = {}) {
  const nota = stars(body.nota, 'Nota geral');
  const aspectos = Object.fromEntries(Object.entries(ASPECTS).map(([k, label]) => [k, stars(body.aspectos?.[k], label)]));
  const recomenda = body.recomenda;
  if (!Number.isInteger(recomenda) || recomenda < 0 || recomenda > 10) throw new HttpError(400, 'Escolha de 0 a 10 o quanto você recomendaria.');
  const conselho = typeof body.conselho === 'string' ? body.conselho.trim() : '';
  if (conselho.length > 600) throw new HttpError(400, 'O recado pode ter até 600 letras.');
  return { nota, aspectos, recomenda, conselho };
}

const avg = (list) => (list.length ? Math.round((list.reduce((a, b) => a + b, 0) / list.length) * 10) / 10 : null);

/** Todas as avaliações de uma produtora (mais novas primeiro). */
export function reviewsOf(db, maker) {
  return db.data.orders
    .filter((o) => o.reviews?.[maker])
    .map((o) => ({ pedido: o.code, userId: o.userId, ...o.reviews[maker] }))
    .sort((a, b) => b.em.localeCompare(a.em));
}

/**
 * Resumo: média geral e por aspecto, e o índice de recomendação (NPS):
 * % de quem deu 9–10 menos % de quem deu 0–6. Vai de −100 a 100.
 */
export function reviewSummary(list) {
  if (list.length === 0) return { total: 0, media: null, aspectos: null, nps: null };
  const promoters = list.filter((r) => r.recomenda >= 9).length;
  const detractors = list.filter((r) => r.recomenda <= 6).length;
  return {
    total: list.length,
    media: avg(list.map((r) => r.nota)),
    aspectos: Object.fromEntries(Object.keys(ASPECTS).map((k) => [k, avg(list.map((r) => r.aspectos[k]))])),
    nps: Math.round(((promoters - detractors) / list.length) * 100),
  };
}
