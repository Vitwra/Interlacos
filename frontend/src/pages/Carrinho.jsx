import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Logo } from '../components/Header';
import Doodle from '../components/Doodle';
import { YarnPath } from '../components/Yarn';
import Footer from '../components/Footer';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { useProducts } from '../context/ProductsContext';
import LoadState from '../components/LoadState';
import { api } from '../api';
import { formatBRL } from '../data/products';
import ProductArt from '../components/ProductArt';
import { AddressText } from '../components/AddressForm';
import './Carrinho.css';

const SHIPPING = {
  entrega: { label: 'Entrega na região', detail: 'R$ 8,00 · em até 2 dias', price: 8 },
  retirada: { label: 'Retirar no encontro semanal', detail: 'Grátis · sábado de manhã', price: 0 },
};

// O pagamento não passa pelo site: é feito direto com cada produtora, nos encontros ou na entrega.
const STEPS = ['Carrinho', 'Entrega', 'Confirmação', 'Pronto!'];
const YARN_SEGMENTS = ['M0 15 C80 3 150 27 233 15', 'S390 3 466 15', 'S620 27 700 15'];

/** Tela depois que o pedido foi criado. */
function Confirmacao({ order }) {
  return (
    <div className="card cart-done">
      <Doodle kind="cowHappy" size={130} />
      <p className="empty-title">Pedido {order.code} recebido!</p>
      <p className="muted">
        {order.items.reduce((n, i) => n + i.qtd, 0)} {order.items.length === 1 && order.items[0].qtd === 1 ? 'item' : 'itens'} ·{' '}
        {SHIPPING[order.delivery].label} · total de <b>{formatBRL(order.total)}</b>
        {order.discount > 0 && <> (com {formatBRL(order.discount)} de desconto do cupom {order.coupon.codigo})</>}
      </p>
      {order.address && <p className="muted small">Entrega em: <AddressText address={order.address} /></p>}
      <p className="muted">
        As produtoras vão confirmar com você. O pagamento de <b>{formatBRL(order.total)}</b> é feito direto
        com elas, {order.delivery === 'retirada' ? 'no encontro semanal' : 'na entrega'}. Acompanhe tudo em “Meus pedidos”.
      </p>
      <div className="cart-done-actions">
        <Link to="/perfil" className="btn btn-primary btn-lg">Ver meus pedidos</Link>
        <Link to="/produtos" className="btn btn-ghost btn-lg">Continuar comprando</Link>
      </div>
    </div>
  );
}

function Steps({ current = 0 }) {
  return (
    <div className="steps">
      <svg className="steps-yarn" viewBox="0 0 700 30" preserveAspectRatio="none" aria-hidden="true">
        <path className="yarn" stroke="#EADFCF" strokeWidth="6" strokeDasharray="1 9" d="M0 15 C80 3 150 27 233 15 S390 3 466 15 S620 27 700 15" />
        <YarnPath color="pink" width={9} shine={false} d={YARN_SEGMENTS.slice(0, Math.max(1, current)).join(' ')} />
      </svg>
      <ol>
        {STEPS.map((s, i) => (
          <li key={s} className={i < current + 1 ? (i === current ? 'is-current' : 'is-done') : i === current + 1 ? 'is-next' : ''}>
            <span>{i + 1}</span>{s}
          </li>
        ))}
      </ol>
    </div>
  );
}

export default function Carrinho() {
  const { lines, count, subtotal, setQty, clear } = useCart();
  const { status: productsStatus, reload: reloadProducts } = useProducts();
  const { user, token } = useAuth();
  const navigate = useNavigate();
  const [ship, setShip] = useState('entrega');
  const [checkout, setCheckout] = useState({ busy: false, error: '', order: null });
  const addresses = user?.addresses ?? [];
  const [addressId, setAddressId] = useState(null);
  // Sem escolha feita (ou se o escolhido foi apagado), usa o principal.
  const chosenAddress = addresses.find((a) => a.id === addressId) ?? addresses.find((a) => a.principal) ?? addresses[0];
  const needsAddress = user && ship === 'entrega' && !chosenAddress;
  const [coupon, setCoupon] = useState('');
  const [couponMsg, setCouponMsg] = useState('');
  // applied: { codigo, desconto, descricao } — prévia vinda da API; o pedido recalcula no servidor
  const [applied, setApplied] = useState(null);
  const [couponBusy, setCouponBusy] = useState(false);

  const frete = count > 0 ? SHIPPING[ship].price : 0;
  const desconto = applied?.desconto ?? 0;

  const checkCoupon = async (codigo) => {
    setCouponBusy(true);
    try {
      const result = await api('/cupons/validar', { method: 'POST', body: { codigo, subtotal } });
      setApplied(result);
      setCouponMsg('');
    } catch (err) {
      setApplied(null);
      setCouponMsg(err.message);
    } finally {
      setCouponBusy(false);
    }
  };

  // Mudou o carrinho? Confere o cupom de novo (percentual e valor mínimo dependem do subtotal).
  const lastSubtotal = useRef(subtotal);
  useEffect(() => {
    if (lastSubtotal.current === subtotal) return;
    lastSubtotal.current = subtotal;
    if (applied && subtotal > 0) checkCoupon(applied.codigo);
  }, [subtotal]); // eslint-disable-line react-hooks/exhaustive-deps
  const makers = [...new Set(lines.map((l) => l.product.maker))];

  const finish = async () => {
    if (!user) {
      navigate('/login', { state: { from: '/carrinho' } });
      return;
    }
    setCheckout({ busy: true, error: '', order: null });
    try {
      const order = await api('/pedidos', {
        method: 'POST',
        token,
        body: {
          itens: lines.map((l) => ({ id: l.product.id, qtd: l.qty })),
          entrega: ship,
          ...(ship === 'entrega' ? { enderecoId: chosenAddress?.id } : {}),
          ...(applied ? { cupom: applied.codigo } : {}),
        },
      });
      clear();
      setApplied(null);
      setCoupon('');
      reloadProducts(); // o estoque mudou
      setCheckout({ busy: false, error: '', order });
    } catch (err) {
      if (err.status === 409) reloadProducts(); // estoque desatualizado
      setCheckout({ busy: false, error: err.message, order: null });
    }
  };

  return (
    <>
      <header className="site-header container">
        <Logo />
        <Link to="/produtos" className="back-link">← Continuar comprando</Link>
      </header>

      <main className="container cart">
        <Steps current={checkout.order ? 3 : 0} />
        <h1 className="cart-title">{checkout.order ? 'Pedido feito!' : 'Seu carrinho'}</h1>

        {checkout.order ? (
          <Confirmacao order={checkout.order} />
        ) : productsStatus !== 'ready' ? (
          <LoadState />
        ) : count === 0 ? (
          <div className="card cart-empty">
            <Doodle kind="cow" size={130} />
            <p className="empty-title">Seu carrinho está vazio</p>
            <p className="muted">A vaquinha está esperando você escolher alguma coisa gostosa.</p>
            <Link to="/produtos" className="btn btn-primary btn-lg">Ver produtos</Link>
          </div>
        ) : (
          <div className="cart-layout">
            <div className="cart-groups">
              {makers.map((maker) => (
                <section className="card cart-group" key={maker}>
                  <div className="cart-group-head">
                    <h2>{maker}</h2>
                    <span className="muted">{lines.find((l) => l.product.maker === maker).product.makerNote}</span>
                  </div>
                  {lines.filter((l) => l.product.maker === maker).map(({ product: p, qty }) => (
                    <div className="cart-line" key={p.id}>
                      <div className="cart-thumb" style={{ background: p.bg }}>
                        <ProductArt product={p} size={64} />
                      </div>
                      <div className="cart-info">
                        <div className="cart-name">{p.name}</div>
                        <div className="muted small">{p.desc}</div>
                        {p.perishable && <span className="chip perish">Perecível · entrega em até 2 dias</span>}
                        {qty >= p.stock && <span className="chip stock-max">{p.stock === 1 ? 'Última unidade' : `Últimas ${p.stock} unidades`}</span>}
                      </div>
                      <div className="qty">
                        <button type="button" onClick={() => setQty(p.id, qty - 1)} aria-label={`Diminuir ${p.name}`}>−</button>
                        <span aria-live="polite">{qty}</span>
                        <button type="button" onClick={() => setQty(p.id, qty + 1)} disabled={qty >= p.stock} aria-label={`Aumentar ${p.name}`}>+</button>
                      </div>
                      <div className="cart-total">{formatBRL(p.price * qty)}</div>
                    </div>
                  ))}
                </section>
              ))}
            </div>

            <aside className="card summary">
              <h2>Resumo</h2>
              <fieldset className="ship">
                <legend>Como você quer receber?</legend>
                {Object.entries(SHIPPING).map(([id, s]) => (
                  <label key={id} className={`ship-option${ship === id ? ' is-on' : ''}`}>
                    <input type="radio" name="ship" value={id} checked={ship === id} onChange={() => setShip(id)} />
                    <span><b>{s.label}</b><br /><small>{s.detail}</small></span>
                  </label>
                ))}
              </fieldset>

              {user && ship === 'entrega' && (
                addresses.length === 0 ? (
                  <p className="ship-address-empty">
                    Para receber em casa, <Link to="/perfil?aba=enderecos">cadastre um endereço</Link>.
                  </p>
                ) : (
                  <div className="field">
                    <label htmlFor="endereco">Entregar em</label>
                    <select id="endereco" className="input" value={chosenAddress.id} onChange={(e) => setAddressId(e.target.value)}>
                      {addresses.map((a) => <option key={a.id} value={a.id}>{a.apelido} · {a.rua}</option>)}
                    </select>
                    <small className="muted small"><AddressText address={chosenAddress} /></small>
                  </div>
                )
              )}

              {applied ? (
                <div className="coupon-applied" role="status">
                  <span><b>{applied.codigo}</b> · {applied.descricao}</span>
                  <button type="button" className="link-btn" onClick={() => { setApplied(null); setCoupon(''); }}>Remover</button>
                </div>
              ) : (
                <form
                  className="coupon"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (coupon.trim()) checkCoupon(coupon.trim());
                    else setCouponMsg('Digite o código do cupom.');
                  }}
                >
                  <label htmlFor="cupom" className="sr-only">Cupom de desconto</label>
                  <input id="cupom" className="input" placeholder="Cupom de desconto" value={coupon} onChange={(e) => setCoupon(e.target.value)} autoCapitalize="characters" />
                  <button type="submit" className="btn btn-soft" disabled={couponBusy}>{couponBusy ? '…' : 'Aplicar'}</button>
                </form>
              )}
              {couponMsg && <p className="coupon-msg" role="alert">{couponMsg}</p>}

              <dl className="totals">
                <dt>Subtotal ({count} {count === 1 ? 'item' : 'itens'})</dt><dd>{formatBRL(subtotal)}</dd>
                {desconto > 0 && <><dt>Desconto ({applied.codigo})</dt><dd className="discount">− {formatBRL(desconto)}</dd></>}
                <dt>Frete</dt><dd>{frete ? formatBRL(frete) : 'Grátis'}</dd>
                <dt className="grand">Total</dt><dd className="grand">{formatBRL(subtotal - desconto + frete)}</dd>
              </dl>
              {checkout.error && <p className="form-error" role="alert">{checkout.error}</p>}
              <button
                type="button"
                className="btn btn-primary btn-lg btn-block"
                onClick={finish}
                disabled={checkout.busy || needsAddress}
                aria-busy={checkout.busy}
              >
                {checkout.busy ? 'Enviando pedido…' : user ? 'Finalizar pedido' : 'Entrar para finalizar'}
              </button>
              <p className="summary-note">Nada é cobrado pelo site: o pagamento é feito direto com cada produtora, no encontro semanal ou na entrega.</p>
            </aside>
          </div>
        )}
      </main>
      <Footer />
    </>
  );
}
