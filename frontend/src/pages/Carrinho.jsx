import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Logo } from '../components/Header';
import Doodle from '../components/Doodle';
import { YarnPath } from '../components/Yarn';
import Footer from '../components/Footer';
import { useCart } from '../context/CartContext';
import { MAKER_NOTES, formatBRL } from '../data/products';
import './Carrinho.css';

const SHIPPING = {
  entrega: { label: 'Entrega na região', detail: 'R$ 8,00 · em até 2 dias', price: 8 },
  retirada: { label: 'Retirar no encontro semanal', detail: 'Grátis · sábado de manhã', price: 0 },
};

const STEPS = ['Carrinho', 'Entrega', 'Pagamento', 'Pronto!'];

function Steps({ current = 0 }) {
  return (
    <div className="steps">
      <svg className="steps-yarn" viewBox="0 0 700 30" preserveAspectRatio="none" aria-hidden="true">
        <path className="yarn" stroke="#EADFCF" strokeWidth="6" strokeDasharray="1 9" d="M0 15 C80 3 150 27 233 15 S390 3 466 15 S620 27 700 15" />
        <YarnPath color="pink" width={9} shine={false} d="M0 15 C80 3 150 27 233 15" />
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
  const { lines, count, subtotal, setQty } = useCart();
  const [ship, setShip] = useState('entrega');
  const [coupon, setCoupon] = useState('');
  const [couponMsg, setCouponMsg] = useState('');

  const frete = count > 0 ? SHIPPING[ship].price : 0;
  const makers = [...new Set(lines.map((l) => l.product.maker))];

  return (
    <>
      <header className="site-header container">
        <Logo />
        <Link to="/produtos" className="back-link">← Continuar comprando</Link>
      </header>

      <main className="container cart">
        <Steps current={0} />
        <h1 className="cart-title">Seu carrinho</h1>

        {count === 0 ? (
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
                    <span className="muted">{MAKER_NOTES[maker]}</span>
                  </div>
                  {lines.filter((l) => l.product.maker === maker).map(({ product: p, qty }) => (
                    <div className="cart-line" key={p.id}>
                      <div className="cart-thumb" style={{ background: p.bg }}>
                        <Doodle kind={p.kind} size={64} />
                      </div>
                      <div className="cart-info">
                        <div className="cart-name">{p.name}</div>
                        <div className="muted small">{p.desc}</div>
                        {p.perishable && <span className="chip perish">Perecível · entrega em até 2 dias</span>}
                      </div>
                      <div className="qty">
                        <button type="button" onClick={() => setQty(p.id, qty - 1)} aria-label={`Diminuir ${p.name}`}>−</button>
                        <span aria-live="polite">{qty}</span>
                        <button type="button" onClick={() => setQty(p.id, qty + 1)} aria-label={`Aumentar ${p.name}`}>+</button>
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

              <form
                className="coupon"
                onSubmit={(e) => { e.preventDefault(); setCouponMsg(coupon.trim() ? 'Cupom inválido ou expirado.' : ''); }}
              >
                <label htmlFor="cupom" className="sr-only">Cupom de desconto</label>
                <input id="cupom" className="input" placeholder="Cupom de desconto" value={coupon} onChange={(e) => setCoupon(e.target.value)} />
                <button type="submit" className="btn btn-soft">Aplicar</button>
              </form>
              {couponMsg && <p className="coupon-msg">{couponMsg}</p>}

              <dl className="totals">
                <dt>Subtotal ({count} {count === 1 ? 'item' : 'itens'})</dt><dd>{formatBRL(subtotal)}</dd>
                <dt>Frete</dt><dd>{frete ? formatBRL(frete) : 'Grátis'}</dd>
                <dt className="grand">Total</dt><dd className="grand">{formatBRL(subtotal + frete)}</dd>
              </dl>
              <Link to="/perfil" className="btn btn-primary btn-lg btn-block">Continuar para entrega</Link>
              <p className="summary-note">Você só paga depois de confirmar a entrega com cada produtora.</p>
            </aside>
          </div>
        )}
        <p className="sample-note">Itens, frete e regras de entrega de exemplo.</p>
      </main>
      <Footer />
    </>
  );
}
