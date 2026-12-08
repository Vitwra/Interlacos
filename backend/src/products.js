// Produtos: formato público e validação do formulário da produtora.
import { HttpError } from './errors.js';
import { CATEGORIES, PRODUCT_KINDS, PRODUCT_COLORS } from './data/seed.js';

const craftIds = CATEGORIES.filter((c) => c.craft).map((c) => c.id);

/** Formato que o front-end usa. Entrega e retirada vêm de GET /api/produtoras. */
export const toPublicProduct = (p) => ({
  ...p,
  tag: craftIds.includes(p.category) ? 'Feito à mão' : 'Da roça',
});

/** Desenho padrão de cada categoria. */
export const DEFAULT_KIND = { bolsas: 'bag', roupas: 'scarf', itens: 'yarn', laticinios: 'cheese', quitandas: 'cookie', horti: 'carrot' };

/**
 * Valida os campos do formulário de produto.
 * partial: na edição, só o que veio no corpo é conferido e trocado.
 */
export function readProduct(body = {}, { partial = false } = {}) {
  const out = {};
  const has = (field) => !partial || body[field] !== undefined;

  if (has('name')) {
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    if (name.length < 2 || name.length > 60) throw new HttpError(400, 'O nome precisa ter de 2 a 60 letras.');
    out.name = name;
  }
  if (has('desc')) {
    const desc = typeof body.desc === 'string' ? body.desc.trim() : '';
    if (desc.length > 80) throw new HttpError(400, 'A descrição pode ter até 80 letras.');
    out.desc = desc;
  }
  if (has('category')) {
    if (!CATEGORIES.some((c) => c.id === body.category)) throw new HttpError(400, 'Escolha uma categoria.');
    out.category = body.category;
  }
  if (has('price')) {
    const price = Number(body.price);
    if (!Number.isFinite(price) || price <= 0 || price > 10000) throw new HttpError(400, 'O preço precisa ser maior que zero (até R$ 10.000).');
    out.price = Math.round(price * 100) / 100;
  }
  if (has('stock')) {
    const stock = Number(body.stock);
    if (!Number.isInteger(stock) || stock < 0 || stock > 9999) throw new HttpError(400, 'A quantidade reservada para o site precisa ser um número inteiro de 0 a 9999.');
    out.stock = stock;
  }
  if (body.perishable !== undefined || !partial) out.perishable = body.perishable === true;
  if (body.active !== undefined || !partial) out.active = body.active !== false;
  if (body.kind !== undefined) {
    if (!PRODUCT_KINDS.includes(body.kind)) throw new HttpError(400, 'Desenho inválido.');
    out.kind = body.kind;
  }
  if (body.bg !== undefined) {
    if (!PRODUCT_COLORS.includes(body.bg)) throw new HttpError(400, 'Cor inválida.');
    out.bg = body.bg;
  }
  return out;
}
