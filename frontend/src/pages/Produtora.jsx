import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import MakerProducts from '../components/MakerProducts';
import MakerSettings from '../components/MakerSettings';
import MakerReviews from '../components/MakerReviews';
import { TicketsPanel } from '../components/Tickets';
import { Stars } from '../components/ReviewForm';
import { fairLabel, fairWhen, pickupLabel } from '../data/pickup';
import { Logo } from '../components/Header';
import Doodle from '../components/Doodle';
import { YarnPath, YarnProgress } from '../components/Yarn';
import Footer from '../components/Footer';
import { AddressText } from '../components/AddressForm';
import { useAuth } from '../context/AuthContext';
import { formatBRL } from '../data/products';
import { api } from '../api';
import './Perfil.css';
import './Produtora.css';

const STATUS = {
  0: { label: 'Cancelado', chip: 'var(--line-soft)', color: 'pink', pct: 0 },
  1: { label: 'Recebido', chip: 'var(--pink)', color: 'pink', pct: 6 },
  2: { label: 'Em preparo', chip: 'var(--butter)', color: 'butter', pct: 38 },
  3: { label: 'A caminho', chip: 'var(--sky)', color: 'lilac', pct: 63 },
  4: { label: 'Entregue', chip: 'var(--sage)', color: 'sage', pct: 100 },
};
// O que o botão principal faz em cada etapa.
const NEXT_ACTION = { 1: 'Começar o preparo', 2: 'Saiu para entrega', 3: 'Marcar como entregue' };
const NEXT_ACTION_PICKUP = { 1: 'Começar o preparo', 2: 'Pronto para retirada', 3: 'Retirado pelo cliente' };

const FILTERS = [
  { id: 'abertos', label: 'Em aberto', test: (o) => o.status >= 1 && o.status < 4 },
  { id: 'receber', label: 'A receber', test: (o) => !o.pago && o.status > 0 },
  { id: 'entregues', label: 'Entregues', test: (o) => o.status === 4 },
  { id: 'cancelados', label: 'Cancelados', test: (o) => o.status === 0 },
  { id: 'todos', label: 'Todos', test: () => true },
];

const dayMonth = (iso) => new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });

const dateTime = (iso) =>
  new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }).replace(' de ', ' ');

function OrderCard({ order, onChange }) {
  const [state, setState] = useState({ busy: false, error: '' });
  const [canceling, setCanceling] = useState(false);
  const [motivo, setMotivo] = useState('');
  const s = STATUS[order.status];
  const rec = order.recebimento ?? { tipo: 'retirada' };
  const actions = rec.tipo === 'entrega' ? NEXT_ACTION : NEXT_ACTION_PICKUP;

  // change: { status } ou { pago }
  const send = async (change) => {
    setState({ busy: true, error: '' });
    try {
      await onChange(order.code, change);
      setState({ busy: false, error: '' });
    } catch (err) {
      setState({ busy: false, error: err.message });
    }
  };

  return (
    <article className="card order maker-order">
      <div className="order-head">
        <h3>Pedido {order.code}</h3>
        <span className="price" title="O que cobrar do cliente">{formatBRL(order.aReceber)}</span>
      </div>
      <p className="muted small">{dateTime(order.createdAt)}</p>

      <div className="maker-order-body">
        <ul className="maker-items">
          {order.items.map((i) => (
            <li key={i.id}><b>{i.qtd}×</b> {i.name} <span className="muted">· {formatBRL(i.price * i.qtd)}</span></li>
          ))}
        </ul>
        <div className="maker-customer">
          <p><b>{order.customer?.name ?? 'Cliente removido'}</b></p>
          {order.customer?.phone && <p className="small">{order.customer.phone}</p>}
          {order.customer?.email && <p className="small muted">{order.customer.email}</p>}
          <p className="small delivery">
            {rec.tipo === 'entrega'
              ? (order.address ? <>Você entrega em: <AddressText address={order.address} /></> : 'Você entrega')
              : rec.tipo === 'feira'
                ? <>Entregar na {fairLabel(rec.feira.tipo).toLowerCase()}: <b>{rec.feira.nome}</b> · {fairWhen(rec.feira)} · {rec.feira.endereco}</>
                : rec.ponto
                  ? <>Retira com você ({pickupLabel(rec.ponto.tipo).toLowerCase()}): <b>{rec.ponto.nome}</b> · {rec.ponto.endereco}</>
                  : 'Retirada'}
          </p>
        </div>
      </div>
      {order.otherMakers.length > 0 && (
        <p className="small muted">Este pedido também tem itens de {order.otherMakers.join(', ')}.</p>
      )}

      {order.cancelado && (
        <div className="canceled-box" role="note">
          <b>{order.cancelado.por === 'cliente' ? 'Cancelado pelo cliente' : order.cancelado.tipo === 'recusado' ? 'Você recusou' : 'Você cancelou'}</b>
          {order.cancelado.motivo ? ` · “${order.cancelado.motivo}”` : ''} · estoque devolvido
        </div>
      )}
      {order.avaliacao && (
        <p className="small order-review">Avaliação do cliente: <Stars value={order.avaliacao.nota} /> · recomendaria {order.avaliacao.recomenda}/10 · veja o recado na aba Avaliações</p>
      )}

      {!order.cancelado && <div className={`maker-payment${order.pago ? ' is-paid' : ''}`}>
        <div>
          <p>
            {order.pago ? 'Recebido' : 'A receber'}: <b>{formatBRL(order.aReceber)}</b>
            {order.pago && order.pagoEm && <span className="muted small"> · em {dayMonth(order.pagoEm)}</span>}
          </p>
          {(order.desconto > 0 || order.taxaEntrega > 0) && (
            <p className="muted small">
              Itens {formatBRL(order.subtotal)}
              {order.desconto > 0 && <> − sua parte do cupom {order.cupom} {formatBRL(order.desconto)}</>}
              {order.taxaEntrega > 0 && <> + entrega {formatBRL(order.taxaEntrega)}</>}
            </p>
          )}
        </div>
        {order.pago ? (
          <button type="button" className="link-btn" disabled={state.busy} onClick={() => send({ pago: false })}>Desfazer</button>
        ) : (
          <button type="button" className="btn btn-soft" disabled={state.busy} onClick={() => send({ pago: true })}>Recebi o pagamento</button>
        )}
      </div>}

      {order.status > 0 && <>
        <YarnProgress value={s.pct} color={s.color} />
        <div className="order-steps"><span>Recebido</span><span>Em preparo</span><span>A caminho</span><span>Entregue</span></div>
      </>}

      {canceling && !order.cancelado && (
        <form className="cancel-box" onSubmit={(e) => { e.preventDefault(); send({ cancelar: true, motivo }); }}>
          <label htmlFor={`mk-mot-${order.code}`}>Por que você vai {order.status === 1 ? 'recusar' : 'cancelar'}? O cliente vai ver.</label>
          <input id={`mk-mot-${order.code}`} className="input" maxLength={200} value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ex.: acabou o leite desta semana" />
          <div className="data-actions">
            <button type="submit" className="btn btn-danger" disabled={state.busy || motivo.trim().length < 3}>{order.status === 1 ? 'Recusar pedido' : 'Cancelar pedido'}</button>
            <button type="button" className="btn btn-ghost" onClick={() => setCanceling(false)}>Voltar</button>
          </div>
        </form>
      )}

      <div className="order-foot">
        <span className="chip" style={{ background: s.chip, color: 'var(--ink)' }}>{s.label}</span>
        {order.pago && <span className="chip paid-chip">Pago</span>}
        {state.error && <span className="form-error" role="alert">{state.error}</span>}
        {order.status >= 1 && order.status < 4 && !canceling && (
          <button type="button" className="link-btn danger" disabled={state.busy} onClick={() => setCanceling(true)}>
            {order.status === 1 ? 'Recusar' : 'Cancelar'}
          </button>
        )}
        {order.status > 1 && !canceling && !(order.status === 4 && order.avaliacao) && (
          <button type="button" className="link-btn" disabled={state.busy} onClick={() => send({ status: order.status - 1 })}>
            Voltar etapa
          </button>
        )}
        {order.status >= 1 && order.status < 4 && !canceling && (
          <button type="button" className="btn btn-primary" disabled={state.busy} onClick={() => send({ status: order.status + 1 })}>
            {state.busy ? 'Salvando…' : actions[order.status]}
          </button>
        )}
      </div>
    </article>
  );
}

export default function Produtora() {
  const { user, sessionId } = useAuth();
  const [data, setData] = useState({ status: 'loading', orders: [], error: '' });
  const [filter, setFilter] = useState('abertos');
  const [params, setParams] = useSearchParams();
  const tab = ['produtos', 'entrega', 'avaliacoes', 'atendimento'].includes(params.get('aba')) ? params.get('aba') : 'pedidos';

  const load = useCallback(() => {
    setData((d) => ({ ...d, status: 'loading' }));
    api('/produtora/pedidos')
      .then((orders) => setData({ status: 'ready', orders, error: '' }))
      .catch((err) => setData({ status: 'error', orders: [], error: err.message }));
  }, [sessionId]);

  useEffect(() => { if (user.role === 'produtora') load(); }, [load, user.role]);

  if (user.role !== 'produtora') return <Navigate to="/perfil" replace />;

  const changeOrder = async (code, change) => {
    const updated = await api(`/produtora/pedidos/${encodeURIComponent(code)}`, { method: 'PATCH', body: change });
    setData((d) => ({ ...d, orders: d.orders.map((o) => (o.code === code ? updated : o)) }));
  };

  const { test } = FILTERS.find((f) => f.id === filter);
  const shown = data.orders.filter(test);
  const open = data.orders.filter((o) => o.status >= 1 && o.status < 4);
  const toReceive = data.orders.filter((o) => !o.pago && o.status > 0).reduce((sum, o) => sum + o.aReceber, 0);

  return (
    <>
      <header className="site-header container">
        <Logo />
        <nav className="header-actions" aria-label="Atalhos">
          <Link to="/produtos" className="btn btn-ghost">Ver a loja</Link>
          <Link to="/perfil" className="btn btn-primary">Meu perfil</Link>
        </nav>
      </header>

      <main className="container profile">
        <section className="greeting maker-greeting">
          <svg className="greeting-yarn" viewBox="0 0 1200 200" preserveAspectRatio="none" aria-hidden="true">
            <YarnPath color="sage" width={10} shine={false} d="M620 210 C700 120 820 190 900 110 S1040 20 1210 60" />
          </svg>
          <div className="greeting-text">
            <p className="kicker">Área da produtora</p>
            <h1>{user.maker}</h1>
            <p className="muted">
              {data.status === 'ready'
                ? `${open.length} ${open.length === 1 ? 'pedido em aberto' : 'pedidos em aberto'} · ${formatBRL(toReceive)} a receber`
                : 'Carregando seus pedidos…'}
            </p>
          </div>
          <Doodle kind="cheese" size={110} className="greeting-cow" />
        </section>

        <div className="maker-tabs" role="tablist" aria-label="Área da produtora">
          {[['pedidos', 'Pedidos'], ['produtos', 'Meus produtos'], ['entrega', 'Perfil e entrega'], ['avaliacoes', 'Avaliações'], ['atendimento', 'Atendimento']].map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              className={`maker-tab${tab === id ? ' is-active' : ''}`}
              onClick={() => setParams(id === 'pedidos' ? {} : { aba: id }, { replace: true })}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === 'avaliacoes' ? <MakerReviews />
          : tab === 'atendimento' ? (
            <div className="maker-list">
              <p className="muted">Reclamações e dúvidas de clientes sobre pedidos seus aparecem aqui. Responda pela conversa: o cliente e a equipe acompanham. Você também pode abrir um chamado para a equipe.</p>
              <TicketsPanel orders={data.orders} empty="Nenhum chamado sobre seus pedidos." />
            </div>
          )
          : tab === 'entrega' ? <MakerSettings /> : tab === 'produtos' ? <MakerProducts /> : (<>
        <div className="maker-filters" role="tablist" aria-label="Filtrar pedidos">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={filter === f.id}
              className={`chip-btn${filter === f.id ? ' is-active' : ''}`}
              onClick={() => setFilter(f.id)}
            >
              {f.label} <span className="tab-count">{data.orders.filter(f.test).length}</span>
            </button>
          ))}
        </div>

        <div className="maker-list">
          {data.status === 'loading' && <p className="muted" role="status">Buscando pedidos…</p>}
          {data.status === 'error' && (
            <div className="card order-empty" role="alert">
              <p>{data.error}</p>
              <button type="button" className="btn btn-primary" onClick={load}>Tentar de novo</button>
            </div>
          )}
          {data.status === 'ready' && shown.length === 0 && (
            <div className="card order-empty">
              <Doodle kind="cow" size={110} />
              <p className="empty-title">{filter === 'abertos' ? 'Tudo em dia!' : 'Nada por aqui'}</p>
              <p className="muted">{filter === 'abertos' ? 'Nenhum pedido esperando por você agora.' : 'Os pedidos aparecem aqui assim que alguém comprar.'}</p>
            </div>
          )}
          {shown.map((o) => <OrderCard key={o.code} order={o} onChange={changeOrder} />)}
        </div>
        </>)}
      </main>
      <Footer />
    </>
  );
}
