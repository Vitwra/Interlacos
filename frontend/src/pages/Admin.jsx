import { TicketList, TicketThread, useTickets } from '../components/Tickets';
import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { Logo } from '../components/Header';
import Doodle from '../components/Doodle';
import { YarnPath } from '../components/Yarn';
import Footer from '../components/Footer';
import { useAuth } from '../context/AuthContext';
import PasswordResets from '../components/PasswordResets';
import { formatBRL } from '../data/products';
import { api } from '../api';
import './Perfil.css';
import './Produtora.css';
import './Admin.css';

/** Carrega uma rota da API com estado de carregando/erro. */
function useApi(path, sessionId) {
  const [state, setState] = useState({ status: 'loading', data: null, error: '' });
  const load = useCallback(() => {
    api(path)
      .then((data) => setState({ status: 'ready', data, error: '' }))
      .catch((err) => setState({ status: 'error', data: null, error: err.message }));
  }, [path, sessionId]);
  useEffect(() => { load(); }, [load]);
  return { ...state, reload: load, setData: (fn) => setState((s) => ({ ...s, data: fn(s.data) })) };
}

function Loading({ state }) {
  if (state.status === 'loading') return <p className="muted" role="status">Carregando…</p>;
  return (
    <div className="card order-empty" role="alert">
      <p>{state.error}</p>
      <button type="button" className="btn btn-primary" onClick={state.reload}>Tentar de novo</button>
    </div>
  );
}

// ---------------- produtoras ----------------
const ACCESS_LABEL = { ativa: 'Ativa', aguardando: 'Esperando o código', expirado: 'Código vencido' };

function AccessStatus({ p }) {
  return (
    <>
      <span className={p.acesso === 'ativa' ? '' : 'muted'}>{ACCESS_LABEL[p.acesso]}</span>
      {p.acesso !== 'ativa' && (
        <><br /><span className="muted small">{p.temConta ? 'Conta criada' : 'Ainda sem conta'}</span></>
      )}
    </>
  );
}

/** O código aparece só agora: o servidor guarda apenas o hash dele. */
function InviteCode({ invite, onClose }) {
  return (
    <div className="card invite-card" role="status">
      <p className="kicker">Código de ativação · {invite.maker}</p>
      <p className="invite-code">{invite.codigo}</p>
      <p className="small">
        Entregue este código a <b>{invite.email}</b> pessoalmente ou por telefone (não por e-mail).
        Ela entra no site com esse e-mail e digita o código em <b>Perfil › Sou produtora</b>. Vale 14 dias e só uma vez.
      </p>
      <p className="muted small">Ele não aparece de novo. Se perder, gere um novo código.</p>
      <button type="button" className="btn btn-ghost" onClick={onClose}>Já anotei</button>
    </div>
  );
}
function Produtoras() {
  const { sessionId } = useAuth();
  const state = useApi('/admin/produtoras', sessionId);
  const [form, setForm] = useState({ email: '', maker: '', fazEntrega: false, taxa: '', areaEntrega: '' });
  const [msg, setMsg] = useState({ error: '', ok: '' });
  const [busy, setBusy] = useState(false);
  const [invite, setInvite] = useState(null); // { email, maker, codigo }: mostrado uma vez, para entregar à produtora

  if (state.status !== 'ready') return <Loading state={state} />;
  const { produtoras, nomes } = state.data;

  const add = async (e) => {
    e.preventDefault();
    setBusy(true);
    setMsg({ error: '', ok: '' });
    try {
      const created = await api('/admin/produtoras', {
        method: 'POST',
        body: {
          email: form.email, maker: form.maker, fazEntrega: form.fazEntrega,
          taxaEntrega: Number(String(form.taxa || '0').replace(',', '.')), areaEntrega: form.areaEntrega,
        },
      });
      setInvite(created);
      setForm({ email: '', maker: '', fazEntrega: false, taxa: '', areaEntrega: '' });
      state.reload();
    } catch (err) {
      setMsg({ error: err.message, ok: '' });
    } finally {
      setBusy(false);
    }
  };

  const newInvite = async (email) => {
    setMsg({ error: '', ok: '' });
    try {
      setInvite(await api(`/admin/produtoras/${encodeURIComponent(email)}/convite`, { method: 'POST' }));
      state.reload();
    } catch (err) {
      setMsg({ error: err.message, ok: '' });
    }
  };

  const remove = async (email) => {
    setMsg({ error: '', ok: '' });
    setInvite(null);
    try {
      await api(`/admin/produtoras/${encodeURIComponent(email)}`, { method: 'DELETE' });
      setMsg({ error: '', ok: `${email} não é mais produtora (a conta de cliente continua).` });
      state.reload();
    } catch (err) {
      setMsg({ error: err.message, ok: '' });
    }
  };

  return (
    <div className="maker-list">
      <form className="card admin-form" onSubmit={add} noValidate>
        <h2 className="admin-form-title">Dar acesso de produtora</h2>
        <div className="field">
          <label htmlFor="ap-email">E-mail da pessoa</label>
          <input id="ap-email" type="email" className="input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="produtora@email.com" />
        </div>
        <div className="field">
          <label htmlFor="ap-maker">Nome da produtora</label>
          <input id="ap-maker" className="input" list="ap-nomes" value={form.maker} onChange={(e) => setForm({ ...form, maker: e.target.value })} placeholder="Ex.: Sítio Boa Vista" maxLength={60} />
          <datalist id="ap-nomes">{nomes.map((n) => <option key={n} value={n} />)}</datalist>
          <small className="muted small">Use o mesmo nome dos produtos para ela cuidar deles, ou um nome novo para começar do zero.</small>
        </div>
        <label className="check wide">
          <input type="checkbox" checked={form.fazEntrega} onChange={(e) => setForm({ ...form, fazEntrega: e.target.checked })} />
          Esta produtora faz entregas
        </label>
        {form.fazEntrega && (
          <>
            <div className="field">
              <label htmlFor="ap-taxa">Taxa de entrega (R$)</label>
              <input id="ap-taxa" className="input" inputMode="decimal" value={form.taxa} onChange={(e) => setForm({ ...form, taxa: e.target.value })} placeholder="8,00 (vazio = grátis)" />
            </div>
            <div className="field">
              <label htmlFor="ap-area">Onde entrega</label>
              <input id="ap-area" className="input" value={form.areaEntrega} maxLength={80} onChange={(e) => setForm({ ...form, areaEntrega: e.target.value })} placeholder="Ex.: Centro e bairros vizinhos" />
            </div>
          </>
        )}
        <p className="muted small wide">Os locais de retirada (casa, feiras, eventos) a própria produtora cadastra em “Perfil e entrega”.</p>
        <div className="data-actions">
          <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Salvando…' : 'Dar acesso'}</button>
        </div>
      </form>
      {msg.error && <p className="form-error" role="alert">{msg.error}</p>}
      {msg.ok && <p className="saved" role="status">{msg.ok}</p>}
      {invite && <InviteCode invite={invite} onClose={() => setInvite(null)} />}

      <div className="card admin-table-wrap">
        <table className="admin-table">
          <thead><tr><th>Produtora</th><th>E-mail</th><th>Acesso</th><th>Entrega</th><th>Produtos</th><th><span className="sr-only">Ações</span></th></tr></thead>
          <tbody>
            {produtoras.map((p) => (
              <tr key={p.email}>
                <td><b>{p.maker}</b></td>
                <td>{p.email}</td>
                <td><AccessStatus p={p} /></td>
                <td>
                  {p.fazEntrega ? `Sim · ${p.taxaEntrega ? formatBRL(p.taxaEntrega) : 'grátis'}` : 'Não'}
                  <br /><span className="muted small">{p.locais} {p.locais === 1 ? 'local' : 'locais'} de retirada</span>
                </td>
                <td>{p.produtos}</td>
                <td>
                  {p.origem === 'env'
                    ? <span className="muted small" title="Definida no .env do servidor">fixa (.env)</span>
                    : (
                      <span className="admin-actions">
                        {p.acesso !== 'ativa' && <button type="button" className="link-btn" onClick={() => newInvite(p.email)}>Novo código</button>}
                        <button type="button" className="link-btn danger" onClick={() => remove(p.email)}>Tirar acesso</button>
                      </span>
                    )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ---------------- cupons ----------------
const EMPTY_COUPON = { codigo: '', tipo: 'percentual', valor: '', minimo: '' };
const num = (t) => Number(String(t).replace(',', '.'));

function Cupons() {
  const { sessionId } = useAuth();
  const state = useApi('/admin/cupons', sessionId);
  const [form, setForm] = useState(EMPTY_COUPON);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (state.status !== 'ready') return <Loading state={state} />;
  const coupons = state.data;

  const create = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const c = await api('/admin/cupons', {
        method: 'POST',
        body: { codigo: form.codigo, tipo: form.tipo, valor: num(form.valor), minimo: form.minimo === '' ? 0 : num(form.minimo) },
      });
      state.setData((list) => [...list, c]);
      setForm(EMPTY_COUPON);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const update = async (codigo, body) => {
    setError('');
    try {
      const c = await api(`/admin/cupons/${encodeURIComponent(codigo)}`, { method: 'PUT', body });
      state.setData((list) => list.map((x) => (x.codigo === codigo ? c : x)));
    } catch (err) { setError(err.message); }
  };

  const remove = async (codigo) => {
    setError('');
    try {
      await api(`/admin/cupons/${encodeURIComponent(codigo)}`, { method: 'DELETE' });
      state.setData((list) => list.filter((x) => x.codigo !== codigo));
    } catch (err) { setError(err.message); }
  };

  return (
    <div className="maker-list">
      <form className="card admin-form" onSubmit={create} noValidate>
        <h2 className="admin-form-title">Novo cupom</h2>
        <div className="field">
          <label htmlFor="ac-cod">Código</label>
          <input id="ac-cod" className="input" value={form.codigo} onChange={(e) => setForm({ ...form, codigo: e.target.value.toUpperCase().replace(/\s/g, '') })} placeholder="BEMVINDO10" maxLength={20} />
        </div>
        <fieldset className="field admin-radio">
          <legend>Tipo</legend>
          <label><input type="radio" name="tipo" checked={form.tipo === 'percentual'} onChange={() => setForm({ ...form, tipo: 'percentual' })} /> % do subtotal</label>
          <label><input type="radio" name="tipo" checked={form.tipo === 'valor'} onChange={() => setForm({ ...form, tipo: 'valor' })} /> Valor em R$</label>
        </fieldset>
        <div className="field">
          <label htmlFor="ac-val">{form.tipo === 'percentual' ? 'Desconto (%)' : 'Desconto (R$)'}</label>
          <input id="ac-val" className="input" inputMode="decimal" value={form.valor} onChange={(e) => setForm({ ...form, valor: e.target.value })} placeholder={form.tipo === 'percentual' ? '10' : '15,00'} />
        </div>
        <div className="field">
          <label htmlFor="ac-min">Compra mínima (R$, opcional)</label>
          <input id="ac-min" className="input" inputMode="decimal" value={form.minimo} onChange={(e) => setForm({ ...form, minimo: e.target.value })} placeholder="0" />
        </div>
        <div className="data-actions">
          <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Criando…' : 'Criar cupom'}</button>
        </div>
      </form>
      {error && <p className="form-error" role="alert">{error}</p>}

      {coupons.length === 0 ? (
        <p className="muted">Nenhum cupom ainda.</p>
      ) : (
        <div className="card admin-table-wrap">
          <table className="admin-table">
            <thead><tr><th>Código</th><th>Desconto</th><th>Mínimo</th><th>Usos</th><th>Situação</th><th><span className="sr-only">Ações</span></th></tr></thead>
            <tbody>
              {coupons.map((c) => (
                <tr key={c.codigo} className={c.ativo ? '' : 'is-off'}>
                  <td><b>{c.codigo}</b></td>
                  <td>{c.tipo === 'percentual' ? `${c.valor}%` : formatBRL(c.valor)}</td>
                  <td>{c.minimo ? formatBRL(c.minimo) : '—'}</td>
                  <td>{c.usos}</td>
                  <td><span className="chip" style={{ background: c.ativo ? 'var(--sage)' : 'var(--line-soft)' }}>{c.ativo ? 'Ativo' : 'Pausado'}</span></td>
                  <td className="admin-actions">
                    <button type="button" className="link-btn" onClick={() => update(c.codigo, { ativo: !c.ativo })}>{c.ativo ? 'Pausar' : 'Ativar'}</button>
                    <button type="button" className="link-btn danger" onClick={() => remove(c.codigo)}>Apagar</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/** Todos os chamados, filtrados pelo andamento; a equipe responde e muda o andamento. */
function Atendimento() {
  const tickets = useTickets('/atendimentos?todos=1');
  const [filter, setFilter] = useState('pendentes');
  const [open, setOpen] = useState(null);
  const FILTERS = [
    ['pendentes', 'Esperando a equipe', (t) => t.status !== 'resolvido' && t.ultima !== 'equipe'],
    ['abertos', 'Não resolvidos', (t) => t.status !== 'resolvido'],
    ['resolvidos', 'Resolvidos', (t) => t.status === 'resolvido'],
    ['todos', 'Todos', () => true],
  ];
  if (open) return <TicketThread code={open} onBack={() => setOpen(null)} onChanged={tickets.reload} />;
  const test = FILTERS.find(([id]) => id === filter)[2];
  return (
    <div className="maker-list">
      <div className="maker-filters" role="tablist" aria-label="Filtrar chamados">
        {FILTERS.map(([id, label, fn]) => (
          <button key={id} type="button" role="tab" aria-selected={filter === id} className={`chip-btn${filter === id ? ' is-active' : ''}`} onClick={() => setFilter(id)}>
            {label} <span className="tab-count">{tickets.list.filter(fn).length}</span>
          </button>
        ))}
      </div>
      <p className="muted small">Moderação do fórum: abra o <Link to="/forum">fórum</Link> com esta conta para remover tópicos e comentários.</p>
      <TicketList tickets={{ ...tickets, list: tickets.list.filter(test) }} onOpen={setOpen} showOwner empty="Nenhum chamado aqui." />
    </div>
  );
}

const TABS = [
  ['produtoras', 'Produtoras', Produtoras], ['cupons', 'Cupons', Cupons],
  ['atendimento', 'Atendimento', Atendimento], ['senhas', 'Senhas', PasswordResets],
];

export default function Admin() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  if (!user.admin) return <Navigate to="/perfil" replace />;

  const tab = TABS.find(([id]) => id === params.get('aba')) ?? TABS[0];
  const Panel = tab[2];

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
        <section className="greeting admin-greeting">
          <svg className="greeting-yarn" viewBox="0 0 1200 200" preserveAspectRatio="none" aria-hidden="true">
            <YarnPath color="butter" width={10} shine={false} d="M620 210 C700 120 820 190 900 110 S1040 20 1210 60" />
          </svg>
          <div className="greeting-text">
            <p className="kicker">Administração</p>
            <h1>Interlaços</h1>
            <p className="muted">Quem vende na loja, cupons de desconto, atendimento e recuperação de senha.</p>
          </div>
          <Doodle kind="yarn" size={100} className="greeting-cow" />
        </section>

        <div className="maker-tabs" role="tablist" aria-label="Administração">
          {TABS.map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab[0] === id}
              className={`maker-tab${tab[0] === id ? ' is-active' : ''}`}
              onClick={() => setParams(id === 'produtoras' ? {} : { aba: id }, { replace: true })}
            >
              {label}
            </button>
          ))}
        </div>
        <Panel />
      </main>
      <Footer />
    </>
  );
}
