// Perfil de cada produtora: observação, se faz entrega (e quanto cobra) e onde dá para retirar.
import { randomUUID } from 'node:crypto';
import { HttpError } from './errors.js';
import { fairsOf } from './fairs.js';

// Locais fixos da produtora. Feiras e eventos têm agenda própria (fairs.js).
export const PICKUP_TYPES = ['casa', 'outro'];
const MAX_POINTS = 8;

const emptyProfile = (name) => ({ name, nota: '', fazEntrega: false, taxaEntrega: 0, areaEntrega: '', pontos: [] });

/** Perfil da produtora; cria um vazio (e guarda) se ainda não existir. */
export function makerProfile(db, name) {
  let profile = db.data.makers.find((m) => m.name === name);
  if (!profile) {
    profile = emptyProfile(name);
    db.data.makers.push(profile);
  }
  return profile;
}

/** Todas as produtoras que têm perfil ou produto. */
export function allMakers(db) {
  const names = new Set([...db.data.makers.map((m) => m.name), ...db.data.products.map((p) => p.maker)]);
  return [...names].map((n) => db.data.makers.find((m) => m.name === n) ?? emptyProfile(n));
}

export const publicMaker = ({ name, nota, fazEntrega, taxaEntrega, areaEntrega, pontos }) =>
  ({ name, nota, fazEntrega, taxaEntrega, areaEntrega, pontos });

const text = (value, label, { min = 0, max }) => {
  const v = typeof value === 'string' ? value.trim() : '';
  if (v.length < min) throw new HttpError(400, `Preencha ${label}.`);
  if (v.length > max) throw new HttpError(400, `${label[0].toUpperCase()}${label.slice(1)} pode ter até ${max} letras.`);
  return v;
};

/** Valida só os campos de entrega (usado também no cadastro pela administração). */
export function readDelivery(body = {}) {
  const fazEntrega = body.fazEntrega === true;
  let taxaEntrega = 0;
  if (fazEntrega) {
    taxaEntrega = Number(body.taxaEntrega ?? 0);
    if (!Number.isFinite(taxaEntrega) || taxaEntrega < 0 || taxaEntrega > 200) throw new HttpError(400, 'A taxa de entrega precisa ser de R$ 0 a R$ 200.');
    taxaEntrega = Math.round(taxaEntrega * 100) / 100;
  }
  return { fazEntrega, taxaEntrega, areaEntrega: fazEntrega ? text(body.areaEntrega, 'a área de entrega', { max: 80 }) : '' };
}

/** Valida o perfil inteiro enviado pela produtora. */
export function readProfile(db, body = {}, current) {
  const pontos = Array.isArray(body.pontos) ? body.pontos : [];
  if (pontos.length > MAX_POINTS) throw new HttpError(400, `Cadastre até ${MAX_POINTS} locais de retirada.`);
  const known = new Set((current?.pontos ?? []).map((p) => p.id));

  const out = {
    nota: text(body.nota, 'a observação', { max: 80 }),
    ...readDelivery(body),
    pontos: pontos.map((p, i) => {
      if (!PICKUP_TYPES.includes(p?.tipo)) throw new HttpError(400, `Escolha o tipo do local ${i + 1}.`);
      return {
        id: known.has(p.id) ? p.id : `pt-${randomUUID().slice(0, 8)}`, // mantém o id para pedidos antigos
        tipo: p.tipo,
        nome: text(p.nome, `o nome do local ${i + 1}`, { min: 2, max: 60 }),
        endereco: text(p.endereco, `o endereço do local ${i + 1}`, { min: 3, max: 120 }),
        quando: text(p.quando, `os dias e horários do local ${i + 1}`, { max: 80 }),
      };
    }),
  };
  if (!out.fazEntrega && out.pontos.length === 0 && fairsOf(db, current.name).length === 0) {
    throw new HttpError(400, 'Ofereça entrega, cadastre um local de retirada ou participe de alguma feira.');
  }
  return out;
}
