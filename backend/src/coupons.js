// Cupons de desconto, criados pela administração.
import { HttpError } from './errors.js';

export const normalizeCode = (code) => (typeof code === 'string' ? code.trim().toUpperCase() : '');

/** Valida os campos do formulário de cupom. */
export function readCoupon(body = {}, { partial = false } = {}) {
  const out = {};
  const has = (f) => !partial || body[f] !== undefined;

  if (!partial) {
    const codigo = normalizeCode(body.codigo);
    if (!/^[A-Z0-9]{4,20}$/.test(codigo)) throw new HttpError(400, 'O código precisa ter de 4 a 20 letras ou números, sem espaços.');
    out.codigo = codigo;
  }
  if (has('tipo')) {
    if (!['percentual', 'valor'].includes(body.tipo)) throw new HttpError(400, 'Escolha desconto em % ou em reais.');
    out.tipo = body.tipo;
  }
  if (has('valor')) {
    const valor = Number(body.valor);
    const tipo = out.tipo ?? body.tipoAtual;
    if (!Number.isFinite(valor) || valor <= 0) throw new HttpError(400, 'O desconto precisa ser maior que zero.');
    if (tipo === 'percentual' && (valor > 90 || !Number.isInteger(valor))) throw new HttpError(400, 'Desconto em % precisa ser um número inteiro de 1 a 90.');
    if (tipo === 'valor' && valor > 1000) throw new HttpError(400, 'Desconto em reais pode ser de até R$ 1.000.');
    out.valor = Math.round(valor * 100) / 100;
  }
  if (has('minimo')) {
    const minimo = body.minimo === '' || body.minimo == null ? 0 : Number(body.minimo);
    if (!Number.isFinite(minimo) || minimo < 0) throw new HttpError(400, 'O valor mínimo precisa ser zero ou mais.');
    out.minimo = Math.round(minimo * 100) / 100;
  }
  if (body.ativo !== undefined || !partial) out.ativo = body.ativo !== false;
  return out;
}

/**
 * Confere o cupom para um subtotal e devolve o desconto em reais.
 * Lança HttpError com a mensagem para o cliente quando não vale.
 */
export function applyCoupon(db, code, subtotal) {
  const coupon = db.data.coupons.find((c) => c.codigo === normalizeCode(code));
  if (!coupon || !coupon.ativo) throw new HttpError(400, 'Cupom inválido ou expirado.');
  if (subtotal < coupon.minimo) {
    throw new HttpError(400, `Este cupom vale para compras a partir de ${coupon.minimo.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}.`);
  }
  const raw = coupon.tipo === 'percentual' ? (subtotal * coupon.valor) / 100 : coupon.valor;
  const desconto = Math.min(subtotal, Math.round(raw * 100) / 100);
  return { coupon, desconto };
}

export const describeCoupon = (c) => (c.tipo === 'percentual'
  ? `${c.valor}% de desconto`
  : `${c.valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })} de desconto`);
