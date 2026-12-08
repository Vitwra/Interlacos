import { useState } from 'react';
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
import { defaultChoice, validChoice } from '../data/pickup';
import CartGroup from '../components/carrinho/CartGroup';
import Confirmacao from '../components/carrinho/Confirmacao';
import { ReceiveSummary, AddressPicker } from '../components/carrinho/CartSummary';
import { useCoupon, CouponField } from '../components/carrinho/Coupon';
import './Carrinho.css';

// O pagamento não passa pelo site: é feito direto com cada produtora, nos encontros ou na entrega.
const STEPS = ['Carrinho', 'Entrega', 'Confirmação', 'Pronto!'];
const YARN_SEGMENTS = ['M0 15 C80 3 150 27 233 15', 'S390 3 466 15', 'S620 27 700 15'];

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
  const { lines, soldOut, count, subtotal, setQty, clear } = useCart();
  const { status: productsStatus, reload: reloadProducts, getMaker, fairsOf: allFairsOf } = useProducts();
  // só feiras que começam daqui a 24 h ou mais (tempo para a produtora preparar a encomenda)
  const fairsOf = (name) => allFairsOf(name).filter((f) => f.aceitaPedidos !== false);
  const { user } = useAuth();
  const navigate = useNavigate();
  // Como receber de cada produtora: { [produtora]: { tipo: 'entrega' } | { tipo: 'retirada', pontoId } }
  const [choices, setChoices] = useState({});
  const [checkout, setCheckout] = useState({ busy: false, error: '', order: null });
  const addresses = user?.addresses ?? [];
  const [addressId, setAddressId] = useState(null);
  // Sem escolha feita (ou se o escolhido foi apagado), usa o principal.
  const chosenAddress = addresses.find((a) => a.id === addressId) ?? addresses.find((a) => a.principal) ?? addresses[0];

  const coupon = useCoupon(subtotal);

  const makerNames = [...new Set(lines.map((l) => l.product.maker))];
  // escolha de cada produtora (a guardada, se ainda vale; senão a padrão)
  const choiceOf = (name) => {
    const m = getMaker(name);
    const f = fairsOf(name);
    return validChoice(m, f, choices[name]) ? choices[name] : defaultChoice(m, f);
  };
  const recebimento = Object.fromEntries(makerNames.map((n) => [n, choiceOf(n)]));
  const semOpcao = makerNames.filter((n) => !recebimento[n]);
  const anyDelivery = makerNames.some((n) => recebimento[n]?.tipo === 'entrega');
  const frete = makerNames.reduce((sum, n) => sum + (recebimento[n]?.tipo === 'entrega' ? getMaker(n).taxaEntrega : 0), 0);
  const needsAddress = user && anyDelivery && !chosenAddress;
  const { applied } = coupon;
  const desconto = applied?.desconto ?? 0;


  const finish = async () => {
    if (!user) {
      navigate('/login', { state: { from: '/carrinho' } });
      return;
    }
    setCheckout({ busy: true, error: '', order: null });
    try {
      const order = await api('/pedidos', {
        method: 'POST',
        body: {
          itens: lines.map((l) => ({ id: l.product.id, qtd: l.qty })),
          recebimento,
          ...(anyDelivery ? { enderecoId: chosenAddress?.id } : {}),
          ...(applied ? { cupom: applied.codigo } : {}),
        },
      });
      clear();
      coupon.remove();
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

        {!checkout.order && productsStatus === 'ready' && soldOut.length > 0 && (
          <div className="card sold-out-alert" role="status">
            <p>
              <strong>{soldOut.length === 1 ? 'Um item esgotou' : `${soldOut.length} itens esgotaram`} no site</strong> e
              {soldOut.length === 1 ? ' saiu' : ' saíram'} da conta: {soldOut.map((p) => p.name).join(', ')}.
            </p>
            <button type="button" className="link-btn" onClick={() => soldOut.forEach((p) => setQty(p.id, 0))}>Ok, tirar do carrinho</button>
          </div>
        )}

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
              {makerNames.map((maker) => (
                <CartGroup
                  key={maker}
                  maker={maker}
                  info={getMaker(maker)}
                  lines={lines.filter((l) => l.product.maker === maker)}
                  fairs={fairsOf(maker)}
                  choice={recebimento[maker]}
                  onChoose={(c) => setChoices((all) => ({ ...all, [maker]: c }))}
                />
              ))}
            </div>

            <aside className="card summary">
              <h2>Resumo</h2>
              <ReceiveSummary makerNames={makerNames} recebimento={recebimento} getMaker={getMaker} fairsOf={fairsOf} />

              {user && anyDelivery && <AddressPicker addresses={addresses} chosen={chosenAddress} onChoose={setAddressId} />}

              <CouponField coupon={coupon} />

              <dl className="totals">
                <dt>Subtotal ({count} {count === 1 ? 'item' : 'itens'})</dt><dd>{formatBRL(subtotal)}</dd>
                {desconto > 0 && <><dt>Desconto ({applied.codigo})</dt><dd className="discount">− {formatBRL(desconto)}</dd></>}
                <dt>Entregas</dt><dd>{anyDelivery ? (frete ? formatBRL(frete) : 'Grátis') : '—'}</dd>
                <dt className="grand">Total</dt><dd className="grand">{formatBRL(subtotal - desconto + frete)}</dd>
              </dl>
              {semOpcao.length > 0 && (
                <p className="form-error" role="alert">
                  {semOpcao.join(', ')} ainda não {semOpcao.length > 1 ? 'informaram' : 'informou'} como entrega. Tire os itens para continuar.
                </p>
              )}
              {checkout.error && <p className="form-error" role="alert">{checkout.error}</p>}
              <button
                type="button"
                className="btn btn-primary btn-lg btn-block"
                onClick={finish}
                disabled={checkout.busy || needsAddress || semOpcao.length > 0}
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
