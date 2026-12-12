// Aba "Meus pedidos": andamento, pagamento por produtora, cancelar, avaliar e comprar de novo.
import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api';
import { Link } from 'react-router-dom';
import { receiveText } from '../../data/pickup';
import ReviewForm, { Stars } from '../ReviewForm';
import { useAuth } from '../../context/AuthContext';
import Doodle from '../Doodle';
import { YarnProgress } from '../Yarn';
import { useCart } from '../../context/CartContext';
import { formatBRL } from '../../data/products';

// status do pedido na API: 1 recebido · 2 em preparo · 3 a caminho · 4 entregue
const STATUS = {
  0: { label: 'Cancelado', chip: 'var(--line-soft)', color: 'pink', pct: 0 },
  1: { label: 'Recebido', chip: 'var(--pink)', color: 'pink', pct: 6 },
  2: { label: 'Em preparo', chip: 'var(--butter)', color: 'butter', pct: 38 },
  3: { label: 'A caminho', chip: 'var(--sky)', color: 'lilac', pct: 63 },
  4: { label: 'Entregue', chip: 'var(--sage)', color: 'sage', pct: 100 },
};


const shortDate = (iso) =>
  new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' }).replace(/ de /g, ' ');

/** "Bolsa Bunny", "Biscoito de nata (2) e mais 1 item"… */
function describe(items) {
  const first = `${items[0].name}${items[0].qtd > 1 ? ` (${items[0].qtd})` : ''}`;
  const rest = items.length - 1;
  if (rest === 0) return first;
  return `${first} e mais ${rest} ${rest === 1 ? 'item' : 'itens'}`;
}

/** Como o cliente recebe os itens de uma produtora. */
function ReceiveText({ f }) {
  return (
    <span className="pay-receive muted small">
      {receiveText(f)}{f.tipo === 'entrega' && f.taxa ? ` · taxa de ${formatBRL(f.taxa)} incluída` : ''}
    </span>
  );
}

const REFRESH_MS = 60_000;

/** Pedidos do usuário logado, vindos da API. */
export function useOrders() {
  const { sessionId } = useAuth();
  const [state, setState] = useState({ status: 'loading', orders: [], error: '' });

  const load = useCallback(() => {
    setState((s) => ({ ...s, status: s.status === 'ready' ? 'ready' : 'loading' }));
    api('/pedidos')
      .then((orders) => setState({ status: 'ready', orders, error: '' }))
      // falha numa atualização em segundo plano: mantém a lista que já está na tela
      .catch((err) => setState((s) => (s.status === 'ready' ? s : { status: 'error', orders: [], error: err.message })));
  }, [sessionId]);

  useEffect(() => { load(); }, [load]);

  // o andamento muda do lado da produtora: atualiza ao voltar para a aba e a cada minuto com ela aberta
  useEffect(() => {
    const refresh = () => { if (document.visibilityState === 'visible') load(); };
    const timer = setInterval(refresh, REFRESH_MS);
    document.addEventListener('visibilitychange', refresh);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', refresh); };
  }, [load]);

  // troca um pedido atualizado (depois de cancelar ou avaliar)
  const replace = useCallback((order) => setState((s) => ({ ...s, orders: s.orders.map((o) => (o.code === order.code ? order : o)) })), []);
  return { ...state, reload: load, replace };
}

function CanceledText({ c, maker }) {
  const who = c.por === 'cliente' ? 'Você cancelou' : c.tipo === 'recusado' ? `${maker} recusou` : `${maker} cancelou`;
  return <span className="pay-receive muted small">{who}{c.motivo ? `: “${c.motivo}”` : ''} · nada a pagar</span>;
}

/** Cancelar (antes do preparo), avaliar (depois da entrega) e pedir ajuda, por produtora. */
function MakerActions({ order, maker, part, status, onUpdated }) {
  const [mode, setMode] = useState(null); // null · 'cancelar' · 'avaliar'
  const [motivo, setMotivo] = useState('');
  const [state, setState] = useState({ busy: false, error: '' });
  const help = `/ajuda?pedido=${encodeURIComponent(order.code)}&produtora=${encodeURIComponent(maker)}`;

  const cancel = async () => {
    setState({ busy: true, error: '' });
    try {
      onUpdated(await api(`/pedidos/${encodeURIComponent(order.code)}/cancelar`, { method: 'POST', body: { produtora: maker, motivo } }));
      setMode(null);
      setState({ busy: false, error: '' });
    } catch (err) { setState({ busy: false, error: err.message }); }
  };

  if (part.cancelado) return null;
  if (mode === 'avaliar') {
    return <div className="maker-actions is-open"><ReviewForm order={order} maker={maker} current={part.avaliacao} onSaved={onUpdated} onCancel={() => setMode(null)} /></div>;
  }
  if (mode === 'cancelar') {
    return (
      <div className="maker-actions is-open cancel-box">
        <label htmlFor={`mot-${order.code}-${maker}`}>Cancelar a parte de {maker}? Conte o motivo para ela (opcional)</label>
        <input id={`mot-${order.code}-${maker}`} className="input" maxLength={200} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
        <div className="data-actions">
          <button type="button" className="btn btn-danger" disabled={state.busy} onClick={cancel}>{state.busy ? 'Cancelando…' : 'Confirmar cancelamento'}</button>
          <button type="button" className="btn btn-ghost" onClick={() => setMode(null)}>Voltar</button>
        </div>
        {state.error && <p className="form-error" role="alert">{state.error}</p>}
      </div>
    );
  }
  return (
    <div className="maker-actions">
      {status === 4 && (part.avaliacao
        ? <span className="small review-mine">Sua avaliação: <Stars value={part.avaliacao.nota} />
            {part.avaliacao.foto && <img src={part.avaliacao.foto} alt="Foto que você enviou" className="review-photo-mini" />}
            <button type="button" className="link-btn" onClick={() => setMode('avaliar')}>Editar</button></span>
        : <button type="button" className="btn btn-soft btn-sm" onClick={() => setMode('avaliar')}>Avaliar a compra</button>)}
      {status === 1 && <button type="button" className="link-btn danger" onClick={() => setMode('cancelar')}>Cancelar</button>}
      <Link to={help} className="link-btn">Problema com este pedido?</Link>
    </div>
  );
}

export default function Pedidos({ orders }) {
  const { add, count } = useCart();
  const [reordered, setReordered] = useState(null);
  const title = <h2 className="panel-title">Meus pedidos</h2>;

  if (orders.status === 'loading') return <>{title}<p className="muted" role="status">Buscando seus pedidos…</p></>;
  if (orders.status === 'error') {
    return (
      <>
        {title}
        <div className="card order-empty" role="alert">
          <p>{orders.error}</p>
          <button type="button" className="btn btn-primary" onClick={orders.reload}>Tentar de novo</button>
        </div>
      </>
    );
  }
  if (orders.orders.length === 0) {
    return (
      <>
        {title}
        <div className="card order-empty">
          <Doodle kind="cow" size={110} />
          <p className="empty-title">Nenhum pedido ainda</p>
          <p className="muted">Quando você finalizar uma compra, ela aparece aqui com o andamento da entrega.</p>
          <Link to="/produtos" className="btn btn-primary">Ver produtos</Link>
        </div>
      </>
    );
  }

  return (
    <>
      {title}
      {orders.orders.map((o) => {
        const s = STATUS[o.status];
        const makers = [...new Set(o.items.map((i) => i.maker))].join(', ');
        return (
          <article className="card order" key={o.code}>
            <div className="order-head">
              <h3>Pedido {o.code} · {describe(o.items)}</h3>
              <span className="price">{o.status === 0 ? <s>{formatBRL(o.total)}</s> : formatBRL(o.aPagar ?? o.total)}</span>
            </div>
            <p className="muted small">{shortDate(o.createdAt)} · {makers}</p>
            <YarnProgress value={s.pct} color={s.color} />
            <div className="order-steps"><span>Recebido</span><span>Em preparo</span><span>A caminho</span><span>Entregue</span></div>
            {o.porProdutora && (
              <div className="pay-box">
                <p className="pay-title">Pagamento direto com {Object.keys(o.porProdutora).length > 1 ? 'cada produtora' : 'a produtora'}</p>
                <ul className="maker-status">
                  {Object.entries(o.porProdutora).map(([maker, p]) => {
                    const st = o.makerStatus?.[maker] ?? o.status;
                    return (
                      <li key={maker}>
                        <span className="dot" style={{ background: STATUS[st].chip }} title={STATUS[st].label} />
                        <span className="pay-maker">{maker}</span>
                        {Object.keys(o.porProdutora).length > 1 && <span className="muted small">{STATUS[st].label}</span>}
                        <b className="pay-value">{formatBRL(p.valor)}</b>
                        {p.cancelado
                          ? <span className="pay-state is-canceled">{p.cancelado.tipo === 'recusado' ? 'Recusado' : 'Cancelado'}</span>
                          : <span className={`pay-state${p.pago ? ' is-paid' : ''}`}>{p.pago ? 'Pago' : 'A pagar'}</span>}
                        {p.cancelado
                          ? <CanceledText c={p.cancelado} maker={maker} />
                          : o.fulfillment?.[maker] && <ReceiveText f={o.fulfillment[maker]} />}
                        <MakerActions order={o} maker={maker} part={p} status={st} onUpdated={orders.replace} />
                      </li>
                    );
                  })}
                  {!o.fulfillment && o.shipping > 0 && ( // pedidos antigos, de antes da entrega por produtora
                    <li><span className="dot" style={{ background: 'var(--line-soft)' }} /><span className="pay-maker">Frete</span><b className="pay-value">{formatBRL(o.shipping)}</b><span className="pay-state">na entrega</span></li>
                  )}
                </ul>
              </div>
            )}
            <div className="order-foot">
              <span className="chip" style={{ background: s.chip, color: 'var(--ink)' }}>{s.label}</span>
              {o.pago && <span className="chip paid-chip">Pago</span>}
              {o.status === 4 && (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => { o.items.forEach((i) => { for (let n = 0; n < i.qtd; n += 1) add(i.id); }); setReordered(o.code); }}
                >
                  {reordered === o.code ? `No carrinho (${count})` : 'Comprar de novo'}
                </button>
              )}
            </div>
          </article>
        );
      })}
    </>
  );
}
