// Público: conferir um cupom no carrinho. Criar e editar cupons fica na administração (admin.js).
import { Router } from 'express';
import { HttpError } from '../errors.js';
import { applyCoupon, describeCoupon } from '../coupons.js';
import { createLimiter } from '../limits.js';

export default function cuponsRouter(db) {
  const router = Router();
  // sem limite, daria para testar milhares de códigos até achar um que vale
  const attempts = createLimiter({ db, name: 'cupom', max: 20, windowMs: 15 * 60 * 1000, message: 'Muitas tentativas de cupom. Espere alguns minutos.' });

  // POST /api/cupons/validar { codigo, subtotal } → { codigo, desconto, descricao }
  // É só uma prévia: o desconto de verdade é calculado de novo ao criar o pedido.
  router.post('/validar', (req, res) => {
    attempts.check(req.ip);
    const subtotal = Number(req.body?.subtotal);
    if (!Number.isFinite(subtotal) || subtotal < 0) throw new HttpError(400, 'Subtotal inválido.');
    attempts.hit(req.ip);
    const { coupon, desconto } = applyCoupon(db, req.body?.codigo, subtotal);
    res.json({ codigo: coupon.codigo, desconto, descricao: describeCoupon(coupon) });
  });

  return router;
}
