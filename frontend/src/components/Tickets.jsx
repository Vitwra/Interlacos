import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../api';
import '../pages/Ajuda.css';

export const TICKET_TYPES = [
  { id: 'duvida', label: 'Dúvida' },
  { id: 'reclamacao', label: 'Reclamação' },
  { id: 'sugestao', label: 'Sugestão' },
];
export const TICKET_STATUS = {
  aberto: { label: 'Aberto', color: 'var(--pink)' },
  em_analise: { label: 'Em análise', color: 'var(--butter)' },
  resolvido: { label: 'Resolvido', color: 'var(--sage)' },
};
const WHO = { cliente: 'Cliente', produtora: 'Produtora', equipe: 'Equipe Interlaços' };

const when = (iso) =>
  new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }).replace(' de ', ' ');

/** Lista de chamados vinda da API. path: '/atendimentos' ou '/atendimentos?todos=1'. */
export function useTickets(path = '/atendimentos') {
  const { token } = useAuth();
  const [state, setState] = useState({ status: 'loading', list: [], error: '' });
  const load = useCallback(() => {
    api(path, { token })
      .then((list) => setState({ status: 'ready', list, error: '' }))
      .catch((err) => setState({ status: 'error', list: [], error: err.message }));
  }, [path, token]);
  useEffect(() => { load(); }, [load]);
  return { ...state, reload: load };
}

export function StatusChip({ status }) {
  const s = TICKET_STATUS[status];
  return <span className="chip" style={{ background: s.color, color: 'var(--ink)' }}>{s.label}</span>;
}

/** Formulário para abrir um chamado. orders: pedidos de quem abre, para escolher (opcional). */
export function TicketForm({ orders = [], initial = {}, onCreated, onCancel }) {
  const { token } = useAuth();
  const [form, setForm] = useState({ tipo: 'duvida', assunto: '', mensagem: '', pedido: '', produtora: '', ...initial });
  const [state, setState] = useState({ busy: false, error: '' });
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value, ...(k === 'pedido' ? { produtora: '' } : {}) });
  const order = orders.find((o) => o.code === form.pedido);
  const makers = order ? [...new Set(order.items.map((i) => i.maker))] : [];

  const submit = async (e) => {
    e.preventDefault();
    setState({ busy: true, error: '' });
    try {
      const body = { tipo: form.tipo, assunto: form.assunto, mensagem: form.mensagem };
      if (form.pedido) body.pedido = form.pedido;
      if (form.produtora) body.produtora = form.produtora;
      const created = await api('/atendimentos', { method: 'POST', token, body });
      onCreated?.(created);
    } catch (err) {
      setState({ busy: false, error: err.message });
    }
  };

  return (
    <form className="card ticket-form" onSubmit={submit} noValidate>
      <fieldset className="ticket-types">
        <legend>Sobre o que é?</legend>
        {TICKET_TYPES.map((t) => (
          <label key={t.id} className={`chip-btn${form.tipo === t.id ? ' is-active' : ''}`}>
            <input type="radio" name="tipo" value={t.id} checked={form.tipo === t.id} onChange={set('tipo')} className="sr-only" />
            {t.label}
          </label>
        ))}
      </fieldset>
      {orders.length > 0 && (
        <div className="field">
          <label htmlFor="tk-pedido">Pedido (opcional)</label>
          <select id="tk-pedido" className="input" value={form.pedido} onChange={set('pedido')}>
            <option value="">Não é sobre um pedido</option>
            {orders.map((o) => <option key={o.code} value={o.code}>{o.code} · {o.items.map((i) => i.name).join(', ').slice(0, 60)}</option>)}
          </select>
        </div>
      )}
      {makers.length > 1 && (
        <div className="field">
          <label htmlFor="tk-maker">Com qual produtora?</label>
          <select id="tk-maker" className="input" value={form.produtora} onChange={set('produtora')}>
            <option value="">Todas do pedido</option>
            {makers.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
        </div>
      )}
      {order && <p className="muted small wide">A produtora {form.produtora || (makers.length > 1 ? 'de cada parte do pedido' : makers[0])} também vai ver e poder responder esta conversa.</p>}
      <div className="field wide">
        <label htmlFor="tk-assunto">Assunto</label>
        <input id="tk-assunto" className="input" value={form.assunto} onChange={set('assunto')} maxLength={100} placeholder="Resumo em poucas palavras" />
      </div>
      <div className="field wide">
        <label htmlFor="tk-msg">Mensagem</label>
        <textarea id="tk-msg" className="input" rows={5} value={form.mensagem} onChange={set('mensagem')} maxLength={2000} placeholder="Conte o que aconteceu ou o que você precisa" />
      </div>
      {state.error && <p className="form-error wide" role="alert">{state.error}</p>}
      <div className="data-actions">
        <button type="submit" className="btn btn-primary" disabled={state.busy}>{state.busy ? 'Enviando…' : 'Enviar'}</button>
        {onCancel && <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancelar</button>}
      </div>
    </form>
  );
}

/** Lista resumida; ao clicar, abre a conversa. */
export function TicketList({ tickets, onOpen, empty = 'Nenhum chamado por aqui.', showOwner = false }) {
  if (tickets.status === 'loading') return <p className="muted" role="status">Buscando chamados…</p>;
  if (tickets.status === 'error') return <p className="form-error" role="alert">{tickets.error}</p>;
  if (tickets.list.length === 0) return <p className="muted">{empty}</p>;
  return (
    <ul className="ticket-list">
      {tickets.list.map((t) => (
        <li key={t.code}>
          <button type="button" className="card ticket-row" onClick={() => onOpen(t.code)}>
            <span className="ticket-main">
              <b>{t.assunto}</b>
              <span className="muted small">
                {t.code} · {t.tipoLabel}{t.pedido ? ` · pedido ${t.pedido}` : ''}
                {showOwner && t.produtoras.length > 0 ? ` · ${t.produtoras.join(', ')}` : ''}
                {' · '}{when(t.updatedAt)}
              </span>
            </span>
            {t.relacao === 'produtora' && <span className="chip about-you">Sobre um pedido seu</span>}
            <StatusChip status={t.status} />
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Conversa de um chamado, com resposta e mudança de andamento. */
export function TicketThread({ code, onBack, onChanged }) {
  const { token } = useAuth();
  const [ticket, setTicket] = useState(null);
  const [error, setError] = useState('');
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api(`/atendimentos/${code}`, { token }).then(setTicket).catch((err) => setError(err.message));
  }, [code, token]);

  const run = async (fn) => {
    setBusy(true); setError('');
    try { const t = await fn(); setTicket(t); onChanged?.(); return true; } catch (err) { setError(err.message); return false; } finally { setBusy(false); }
  };
  const send = async (e) => {
    e.preventDefault();
    if (await run(() => api(`/atendimentos/${code}/mensagens`, { method: 'POST', token, body: { texto: reply } }))) setReply('');
  };
  const setStatus = (status) => run(() => api(`/atendimentos/${code}`, { method: 'PATCH', token, body: { status } }));

  if (!ticket) return error ? <p className="form-error" role="alert">{error}</p> : <p className="muted" role="status">Abrindo…</p>;
  const rel = ticket.relacao;

  return (
    <section className="card ticket-thread" aria-label={`Chamado ${ticket.code}`}>
      <button type="button" className="link-btn" onClick={onBack}>← Voltar</button>
      <div className="ticket-head">
        <h3>{ticket.assunto}</h3>
        <StatusChip status={ticket.status} />
      </div>
      <p className="muted small">
        {ticket.code} · {ticket.tipoLabel}{ticket.pedido ? ` · pedido ${ticket.pedido}` : ''}
        {rel !== 'dono' && <> · aberto por {ticket.autor.nome}{ticket.autor.email ? ` (${ticket.autor.email})` : ''}</>}
        {ticket.produtoras.length > 0 && <> · acompanha: {ticket.produtoras.join(', ')}</>}
      </p>

      <ol className="messages">
        {ticket.mensagens.map((m) => (
          <li key={m.id} className={`message from-${m.autor.tipo}${m.minha ? ' is-mine' : ''}`}>
            <p className="message-who"><b>{m.minha ? 'Você' : m.autor.nome}</b> <span className="muted small">· {WHO[m.autor.tipo]} · {when(m.em)}</span></p>
            <p className="message-text">{m.texto}</p>
          </li>
        ))}
      </ol>

      <form className="reply" onSubmit={send}>
        <label htmlFor="tk-reply" className="sr-only">Responder</label>
        <textarea id="tk-reply" className="input" rows={3} value={reply} onChange={(e) => setReply(e.target.value)} maxLength={2000}
          placeholder={ticket.status === 'resolvido' && rel === 'dono' ? 'Escrever de novo reabre o chamado' : 'Escreva sua resposta'} />
        <div className="data-actions">
          <button type="submit" className="btn btn-primary" disabled={busy || reply.trim().length < 2}>Responder</button>
          {rel === 'dono' && ticket.status !== 'resolvido' && <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => setStatus('resolvido')}>Meu problema foi resolvido</button>}
          {rel === 'equipe' && (
            <label className="status-select">
              Andamento{' '}
              <select className="input" value={ticket.status} disabled={busy} onChange={(e) => setStatus(e.target.value)}>
                {Object.entries(TICKET_STATUS).map(([id, s]) => <option key={id} value={id}>{s.label}</option>)}
              </select>
            </label>
          )}
        </div>
        {error && <p className="form-error" role="alert">{error}</p>}
      </form>
      {rel === 'dono' && <p className="muted small">Quer ouvir outras pessoas? <Link to="/forum?novo=1">Leve o assunto para o fórum</Link> (sem dados pessoais).</p>}
    </section>
  );
}

/** Lista + conversa + formulário juntos (usado na Ajuda e no perfil). */
export function TicketsPanel({ path = '/atendimentos', orders = [], allowNew = true, empty, showOwner, initialOpen = null, initialForm = null }) {
  const tickets = useTickets(path);
  const [open, setOpen] = useState(initialOpen);
  const [creating, setCreating] = useState(!!initialForm);

  if (open) return <TicketThread code={open} onBack={() => setOpen(null)} onChanged={tickets.reload} />;
  return (
    <div className="tickets-panel">
      {allowNew && (creating
        ? <TicketForm orders={orders} initial={initialForm ?? {}} onCancel={() => setCreating(false)} onCreated={(t) => { setCreating(false); tickets.reload(); setOpen(t.code); }} />
        : <button type="button" className="add-dashed" onClick={() => setCreating(true)}>+ Abrir um chamado</button>)}
      <TicketList tickets={tickets} onOpen={setOpen} empty={empty} showOwner={showOwner} />
    </div>
  );
}
