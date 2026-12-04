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
import { defaultChoice, fairLabel, fairWhen, receiveText, validChoice } from '../data/pickup';
import PlaceIcon from '../components/PlaceIcon';
import './Carrinho.css';

// O pagamento não passa pelo site: é feito direto com cada produtora, nos encontros ou na entrega.
const STEPS = ['Carrinho', 'Entrega', 'Confirmação', 'Pronto!'];
const YARN_SEGMENTS = ['M0 15 C80 3 150 27 233 15', 'S390 3 466 15', 'S620 27 700 15'];

/** Opções de recebimento de uma produtora, separadas em: locais dela, feiras e entrega. */
function ReceiveChoice({ maker, fairs, name, value, onChange }) {
  if (!maker || (!maker.fazEntrega && maker.pontos.length === 0 && fairs.length === 0)) {
    return <p className="receive-none">Esta produtora ainda não informou como entrega.</p>;
  }
  const same = (c) => value && value.tipo === c.tipo && value.pontoId === c.pontoId && value.feiraId === c.feiraId;
  const radio = `rec-${name}`;
  // função (não componente) para o React não recriar o rádio a cada clique e manter o foco do teclado
  const option = ({ key, choice, icon, title, badge, detail }) => (
    <label key={key} className={`ship-option receive-option${same(choice) ? ' is-on' : ''}`}>
      <input type="radio" name={radio} checked={!!same(choice)} onChange={() => onChange(choice)} />
      <PlaceIcon kind={icon} />
      <span>
        <b>{title}</b> {badge && <span className={`receive-type type-${icon}`}>{badge}</span>}<br />
        <small>{detail}</small>
      </span>
    </label>
  );

  return (
    <fieldset className="receive">
      <legend>Como receber de {name}</legend>
      {maker.pontos.length > 0 && <p className="receive-group">Retirar com a produtora · combine o horário</p>}
      {maker.pontos.map((p) => (
        option({ key: p.id, choice: { tipo: 'retirada', pontoId: p.id }, icon: p.tipo, title: p.nome, badge: p.tipo === 'casa' ? 'Casa da produtora' : 'Local da produtora', detail: `${p.endereco}${p.quando ? ` · ${p.quando}` : ''} · grátis` })
      ))}
      {fairs.length > 0 && <p className="receive-group">Retirar numa feira ou evento · data marcada</p>}
      {fairs.slice(0, 4).map((f) => (
        option({ key: f.id, choice: { tipo: 'feira', feiraId: f.id }, icon: 'feira', title: f.nome, badge: fairWhen(f), detail: `${fairLabel(f.tipo)} · ${f.endereco} · grátis` })
      ))}
      {maker.fazEntrega && (
        <>
          <p className="receive-group">Entrega</p>
          {option({ choice: { tipo: 'entrega' }, icon: 'entrega', title: 'Ela entrega na sua casa', detail: `${maker.taxaEntrega ? `+ ${formatBRL(maker.taxaEntrega)} pagos a ela` : 'Sem taxa'}${maker.areaEntrega ? ` · atende ${maker.areaEntrega}` : ''}` })}
        </>
      )}
    </fieldset>
  );
}

/** Tela depois que o pedido foi criado. */
function Confirmacao({ order }) {
  return (
    <div className="card cart-done">
      <Doodle kind="cowHappy" size={130} />
      <p className="empty-title">Pedido {order.code} recebido!</p>
      <p className="muted">
        {order.items.reduce((n, i) => n + i.qtd, 0)} {order.items.length === 1 && order.items[0].qtd === 1 ? 'item' : 'itens'} ·
        total de <b>{formatBRL(order.total)}</b>
        {order.discount > 0 && <> (com {formatBRL(order.discount)} de desconto do cupom {order.coupon.codigo})</>}
      </p>
      <ul className="done-list">
        {Object.entries(order.porProdutora).map(([maker, share]) => {
          const f = order.fulfillment[maker];
          return (
            <li key={maker}>
              <b>{maker}</b> · pague {formatBRL(share.valor)} a ela<br />
              <span className="muted small">
                {receiveText(f)}{f.tipo === 'entrega' && f.taxa ? ` (taxa de ${formatBRL(f.taxa)} incluída)` : ''}
              </span>
            </li>
          );
        })}
      </ul>
      {order.address && <p className="muted small">Endereço da entrega: <AddressText address={order.address} /></p>}
      <p className="muted">O pagamento é feito direto com cada produtora, na retirada ou na entrega. Acompanhe tudo em “Meus pedidos”.</p>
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
  const { lines, soldOut, count, subtotal, setQty, clear } = useCart();
  const { status: productsStatus, reload: reloadProducts, getMaker, fairsOf } = useProducts();
  const { user, token } = useAuth();
  const navigate = useNavigate();
  // Como receber de cada produtora: { [produtora]: { tipo: 'entrega' } | { tipo: 'retirada', pontoId } }
  const [choices, setChoices] = useState({});
  const [checkout, setCheckout] = useState({ busy: false, error: '', order: null });
  const addresses = user?.addresses ?? [];
  const [addressId, setAddressId] = useState(null);
  // Sem escolha feita (ou se o escolhido foi apagado), usa o principal.
  const chosenAddress = addresses.find((a) => a.id === addressId) ?? addresses.find((a) => a.principal) ?? addresses[0];

  const [coupon, setCoupon] = useState('');
  const [couponMsg, setCouponMsg] = useState('');
  // applied: { codigo, desconto, descricao } — prévia vinda da API; o pedido recalcula no servidor
  const [applied, setApplied] = useState(null);
  const [couponBusy, setCouponBusy] = useState(false);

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
          recebimento,
          ...(anyDelivery ? { enderecoId: chosenAddress?.id } : {}),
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
              {makers.map((maker) => (
                <section className="card cart-group" key={maker}>
                  <div className="cart-group-head">
                    <h2>{maker}</h2>
                    <span className="muted">{getMaker(maker)?.nota}</span>
                  </div>
                  {lines.filter((l) => l.product.maker === maker).map(({ product: p, qty }) => (
                    <div className="cart-line" key={p.id}>
                      <div className="cart-thumb" style={{ background: p.bg }}>
                        <ProductArt product={p} size={64} />
                      </div>
                      <div className="cart-info">
                        <div className="cart-name">{p.name}</div>
                        <div className="muted small">{p.desc}</div>
                        {p.perishable && <span className="chip perish">Perecível</span>}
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
                  <ReceiveChoice
                    maker={getMaker(maker)}
                    fairs={fairsOf(maker)}
                    name={maker}
                    value={recebimento[maker]}
                    onChange={(c) => setChoices((all) => ({ ...all, [maker]: c }))}
                  />
                </section>
              ))}
            </div>

            <aside className="card summary">
              <h2>Resumo</h2>
              <ul className="receive-summary">
                {makerNames.map((n) => {
                  const c = recebimento[n];
                  const ponto = c?.tipo === 'retirada' && getMaker(n).pontos.find((p) => p.id === c.pontoId);
                  const feira = c?.tipo === 'feira' && fairsOf(n).find((f) => f.id === c.feiraId);
                  return (
                    <li key={n}>
                      <b>{n}</b>
                      <span className="muted small">
                        {!c ? 'sem forma de entrega'
                          : c.tipo === 'entrega' ? 'entrega'
                            : c.tipo === 'feira' ? `${feira.nome}, ${fairWhen(feira).split(' · ')[0]}`
                              : `retirar: ${ponto.nome}`}
                      </span>
                    </li>
                  );
                })}
              </ul>

              {user && anyDelivery && (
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
