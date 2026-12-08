// Cupom de desconto do carrinho.
import { useEffect, useRef, useState } from 'react';
import { api } from '../../api';

/**
 * Cupom do carrinho. A prévia vem da API (/cupons/validar); o pedido recalcula no servidor.
 * Quando o subtotal muda, confere de novo (percentual e valor mínimo dependem dele).
 */
export function useCoupon(subtotal) {
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState('');
  // applied: { codigo, desconto, descricao } — prévia vinda da API; o pedido recalcula no servidor
  const [applied, setApplied] = useState(null);
  const [busy, setBusy] = useState(false);

  const check = async (codigo) => {
    setBusy(true);
    try {
      const result = await api('/cupons/validar', { method: 'POST', body: { codigo, subtotal } });
      setApplied(result);
      setMsg('');
    } catch (err) {
      setApplied(null);
      setMsg(err.message);
    } finally {
      setBusy(false);
    }
  };

  // Mudou o carrinho? Confere o cupom de novo (percentual e valor mínimo dependem do subtotal).
  const lastSubtotal = useRef(subtotal);
  useEffect(() => {
    if (lastSubtotal.current === subtotal) return;
    lastSubtotal.current = subtotal;
    if (applied && subtotal > 0) check(applied.codigo);
  }, [subtotal]); // eslint-disable-line react-hooks/exhaustive-deps
  const remove = () => { setApplied(null); setCode(''); };

  return { code, setCode, msg, setMsg, applied, busy, check, remove };
}

/** Campo do cupom, ou o cupom aplicado com "Remover". */
export function CouponField({ coupon }) {
  const { code, setCode, msg, setMsg, applied, busy, check, remove } = coupon;
  return (
    <>
      {applied ? (
        <div className="coupon-applied" role="status">
          <span><b>{applied.codigo}</b> · {applied.descricao}</span>
          <button type="button" className="link-btn" onClick={remove}>Remover</button>
        </div>
      ) : (
        <form
          className="coupon"
          onSubmit={(e) => {
            e.preventDefault();
            if (code.trim()) check(code.trim());
            else setMsg('Digite o código do cupom.');
          }}
        >
          <label htmlFor="cupom" className="sr-only">Cupom de desconto</label>
          <input id="cupom" className="input" placeholder="Cupom de desconto" value={code} onChange={(e) => setCode(e.target.value)} autoCapitalize="characters" />
          <button type="submit" className="btn btn-soft" disabled={busy}>{busy ? '…' : 'Aplicar'}</button>
        </form>
      )}
      {msg && <p className="coupon-msg" role="alert">{msg}</p>}
    </>
  );
}
