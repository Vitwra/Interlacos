// Feiras e eventos: datas em que produtoras vendem e entregam encomendas.
import { HttpError } from './errors.js';
import { isoDate } from './data/seed.js';

export const FAIR_TYPES = ['feira', 'evento', 'encontro'];
export const today = () => isoDate(new Date());

/** Ordenadas por data e horário; por padrão só as de hoje em diante. */
export function upcomingFairs(db, { includePast = false } = {}) {
  const t = today();
  return db.data.fairs
    .filter((f) => includePast || f.data >= t)
    .sort((a, b) => (a.data + a.inicio).localeCompare(b.data + b.inicio));
}

/** Próximas feiras de que uma produtora participa. */
export const fairsOf = (db, maker) => upcomingFairs(db).filter((f) => f.produtoras.includes(maker));

/** Cópia guardada no pedido (sem a lista de produtoras). */
export const fairSnapshot = ({ id, nome, tipo, endereco, data, inicio, fim }) => ({ id, nome, tipo, endereco, data, inicio, fim });

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export function readFair(body = {}, { isNew }) {
  const text = (field, label, min, max) => {
    const v = typeof body[field] === 'string' ? body[field].trim() : '';
    if (v.length < min) throw new HttpError(400, `Preencha ${label}.`);
    if (v.length > max) throw new HttpError(400, `${label[0].toUpperCase()}${label.slice(1)} pode ter até ${max} letras.`);
    return v;
  };
  const out = {
    nome: text('nome', 'o nome', 3, 60),
    tipo: FAIR_TYPES.includes(body.tipo) ? body.tipo : (() => { throw new HttpError(400, 'Escolha feira, evento ou encontro.'); })(),
    endereco: text('endereco', 'o endereço', 3, 120),
    descricao: text('descricao', 'a descrição', 0, 200),
  };
  const data = typeof body.data === 'string' ? body.data : '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data) || Number.isNaN(Date.parse(`${data}T00:00:00`))) throw new HttpError(400, 'Data inválida.');
  if (isNew && data < today()) throw new HttpError(400, 'A data já passou.');
  if (!TIME_RE.test(body.inicio ?? '') || !TIME_RE.test(body.fim ?? '')) throw new HttpError(400, 'Informe o horário de início e fim (ex.: 07:00).');
  if (body.fim <= body.inicio) throw new HttpError(400, 'O horário de fim precisa ser depois do início.');
  return { ...out, data, inicio: body.inicio, fim: body.fim };
}
