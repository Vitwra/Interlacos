import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { useProducts } from '../context/ProductsContext';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import AddressForm, { AddressText } from '../components/AddressForm';
import { receiveText } from '../data/pickup';
import FavoriteButton from '../components/FavoriteButton';
import ReviewForm, { Stars } from '../components/ReviewForm';
import { TicketsPanel } from '../components/Tickets';
import ProductArt from '../components/ProductArt';
import { useAuth, initialOf } from '../context/AuthContext';
import { Logo } from '../components/Header';
import Doodle from '../components/Doodle';
import { YarnPath, YarnProgress } from '../components/Yarn';
import Footer from '../components/Footer';
import { useCart } from '../context/CartContext';
import { formatBRL } from '../data/products';
import './Perfil.css';

const MENU = [
  { id: 'pedidos', label: 'Meus pedidos', dot: 'var(--yarn-pink)' },
  { id: 'favoritos', label: 'Favoritos', dot: 'var(--yarn-butter)' },
  { id: 'atendimento', label: 'Atendimento', dot: 'var(--yarn-lilac)' },
  { id: 'enderecos', label: 'Endereços', dot: 'var(--yarn-sage)' },
  { id: 'dados', label: 'Dados da conta', dot: '#9FC3D6' },
];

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

/** Pedidos do usuário logado, vindos da API. */
function useOrders() {
  const { token } = useAuth();
  const [state, setState] = useState({ status: 'loading', orders: [], error: '' });

  const load = useCallback(() => {
    setState((s) => ({ ...s, status: s.status === 'ready' ? 'ready' : 'loading' }));
    api('/pedidos', { token })
      .then((orders) => setState({ status: 'ready', orders, error: '' }))
      .catch((err) => setState({ status: 'error', orders: [], error: err.message }));
  }, [token]);

  useEffect(() => { load(); }, [load]);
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
  const { token } = useAuth();
  const [mode, setMode] = useState(null); // null · 'cancelar' · 'avaliar'
  const [motivo, setMotivo] = useState('');
  const [state, setState] = useState({ busy: false, error: '' });
  const help = `/ajuda?pedido=${encodeURIComponent(order.code)}&produtora=${encodeURIComponent(maker)}`;

  const cancel = async () => {
    setState({ busy: true, error: '' });
    try {
      onUpdated(await api(`/pedidos/${encodeURIComponent(order.code)}/cancelar`, { method: 'POST', token, body: { produtora: maker, motivo } }));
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
        ? <span className="small">Sua avaliação: <Stars value={part.avaliacao.nota} /> <button type="button" className="link-btn" onClick={() => setMode('avaliar')}>Editar</button></span>
        : <button type="button" className="btn btn-soft btn-sm" onClick={() => setMode('avaliar')}>Avaliar a compra</button>)}
      {status === 1 && <button type="button" className="link-btn danger" onClick={() => setMode('cancelar')}>Cancelar</button>}
      <Link to={help} className="link-btn">Problema com este pedido?</Link>
    </div>
  );
}

function Pedidos({ orders }) {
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

function Favoritos() {
  const { getProduct } = useProducts();
  const { user } = useAuth();
  const { add, has } = useCart();
  const favorites = user.favorites.map(getProduct).filter(Boolean);

  if (favorites.length === 0) {
    return (
      <>
        <h2 className="panel-title">Favoritos</h2>
        <div className="card order-empty">
          <Doodle kind="berry" size={90} />
          <p className="empty-title">Nenhum favorito ainda</p>
          <p className="muted">Toque no coraçãozinho dos produtos para guardar aqui o que você gostou.</p>
          <Link to="/produtos" className="btn btn-primary">Ver produtos</Link>
        </div>
      </>
    );
  }

  return (
    <>
      <h2 className="panel-title">Favoritos</h2>
      <div className="fav-grid">
        {favorites.map((p) => (
          <article className="card fav" key={p.id}>
            <FavoriteButton product={p} />
            <Link to={`/produtos?categoria=${p.category}`} className="fav-link">
              <span className="fav-thumb" style={{ background: p.bg }}><ProductArt product={p} size="50%" /></span>
              <span className="fav-name">{p.name}</span>
            </Link>
            <span className="muted small">por {p.maker}</span>
            <div className="fav-foot">
              <span className="price">{formatBRL(p.price)}</span>
              <button type="button" className={`btn ${has(p.id) ? 'btn-added' : 'btn-primary'}`} onClick={() => add(p.id)} disabled={p.stock === 0}>
                {p.stock === 0 ? 'Esgotado' : has(p.id) ? '+1' : 'Adicionar'}
              </button>
            </div>
          </article>
        ))}
      </div>
    </>
  );
}

function Atendimento({ orders }) {
  return (
    <>
      <h2 className="panel-title">Atendimento</h2>
      <p className="muted">Suas dúvidas, reclamações e sugestões. Veja também as <Link to="/ajuda">perguntas frequentes</Link>.</p>
      <TicketsPanel orders={orders.orders} empty="Você ainda não abriu nenhum chamado." />
    </>
  );
}

function Enderecos() {
  const { user, addressRequest } = useAuth();
  const addresses = user.addresses;
  // null: só a lista · 'novo': formulário vazio · id: editando aquele endereço
  const [editing, setEditing] = useState(addresses.length === 0 ? 'novo' : null);
  const [error, setError] = useState('');

  const run = async (path, method) => {
    setError('');
    try { await addressRequest(path, method); } catch (err) { setError(err.message); }
  };

  return (
    <>
      <h2 className="panel-title">Endereços</h2>
      {addresses.length === 0 && <p className="muted">Cadastre um endereço para receber seus pedidos em casa.</p>}
      {error && <p className="form-error" role="alert">{error}</p>}

      {addresses.map((a) => (editing === a.id ? (
        <AddressForm
          key={a.id}
          initial={a}
          onCancel={() => setEditing(null)}
          onSave={async (form) => { await addressRequest(`/${a.id}`, 'PUT', form); setEditing(null); }}
        />
      ) : (
        <div className="card address-card" key={a.id}>
          <div className="address-head">
            <h3>{a.apelido}</h3>
            {a.principal && <span className="chip" style={{ background: 'var(--butter)' }}>Principal</span>}
          </div>
          <p className="address"><AddressText address={a} /></p>
          <div className="address-actions">
            <button type="button" className="link-btn" onClick={() => setEditing(a.id)}>Editar</button>
            {!a.principal && <button type="button" className="link-btn" onClick={() => run(`/${a.id}/principal`, 'POST')}>Tornar principal</button>}
            <button type="button" className="link-btn danger" onClick={() => run(`/${a.id}`, 'DELETE')}>Remover</button>
          </div>
        </div>
      )))}

      {editing === 'novo' ? (
        <AddressForm
          initial={{ principal: addresses.length === 0 }}
          submitLabel="Adicionar endereço"
          onCancel={addresses.length ? () => setEditing(null) : undefined}
          onSave={async (form) => { await addressRequest('', 'POST', form); setEditing(null); }}
        />
      ) : (
        <button type="button" className="add-dashed" onClick={() => setEditing('novo')}>+ Adicionar endereço</button>
      )}
    </>
  );
}

function Dados() {
  const { user, updateProfile } = useAuth();
  const [form, setForm] = useState({ nome: user.name, telefone: user.phone ?? '' });
  const [state, setState] = useState({ busy: false, saved: false, error: '' });

  const update = (field) => (e) => {
    setForm({ ...form, [field]: e.target.value });
    setState((s) => ({ ...s, saved: false }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.nome.trim()) {
      setState({ busy: false, saved: false, error: 'Informe seu nome.' });
      return;
    }
    setState({ busy: true, saved: false, error: '' });
    try {
      await updateProfile({ nome: form.nome.trim(), telefone: form.telefone.trim() || null });
      setState({ busy: false, saved: true, error: '' });
    } catch (err) {
      setState({ busy: false, saved: false, error: err.message });
    }
  };

  return (
    <>
      <h2 className="panel-title">Dados da conta</h2>
      <form className="card data-form" onSubmit={handleSubmit} noValidate>
        <div className="field"><label htmlFor="pn">Nome</label><input id="pn" className="input" value={form.nome} onChange={update('nome')} autoComplete="name" /></div>
        <div className="field">
          <label htmlFor="pe">E-mail</label>
          <input id="pe" type="email" className="input" value={user.email} readOnly aria-describedby="pe-hint" />
          <small id="pe-hint" className="muted small">O e-mail é usado para entrar e não pode ser trocado por aqui.</small>
        </div>
        <div className="field"><label htmlFor="pt">Celular</label><input id="pt" type="tel" className="input" value={form.telefone} onChange={update('telefone')} placeholder="(00) 9 0000-0000" autoComplete="tel" /></div>
        <div className="data-actions">
          <button type="submit" className="btn btn-primary" disabled={state.busy}>{state.busy ? 'Salvando…' : 'Salvar alterações'}</button>
          {state.saved && <span className="saved" role="status">Alterações salvas!</span>}
          {state.error && <span className="form-error" role="alert">{state.error}</span>}
        </div>
      </form>
      <p className="muted small">Como usamos seus dados: <Link to="/termos">termos de uso e política de privacidade</Link>.</p>
      <DeleteAccount />
    </>
  );
}

/** Excluir a conta (LGPD): pede a senha de novo. */
function DeleteAccount() {
  const { deleteAccount } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [senha, setSenha] = useState('');
  const [state, setState] = useState({ busy: false, error: '' });

  const submit = async (e) => {
    e.preventDefault();
    setState({ busy: true, error: '' });
    try {
      await deleteAccount(senha);
      navigate('/', { replace: true });
    } catch (err) { setState({ busy: false, error: err.message }); }
  };

  if (!open) return <button type="button" className="link-btn danger delete-account" onClick={() => setOpen(true)}>Excluir minha conta</button>;
  return (
    <form className="card data-form danger-zone" onSubmit={submit}>
      <div className="wide">
        <h3>Excluir minha conta</h3>
        <p className="small">
          Apagamos seu nome, e-mail, telefone e endereços. Os pedidos continuam no histórico das produtoras, sem seus dados.
          Não dá para desfazer. Pedidos em andamento precisam ser entregues ou cancelados antes.
        </p>
      </div>
      <div className="field"><label htmlFor="del-pw">Confirme sua senha</label><input id="del-pw" type="password" className="input" value={senha} onChange={(e) => setSenha(e.target.value)} autoComplete="current-password" /></div>
      <div className="data-actions">
        <button type="submit" className="btn btn-danger" disabled={state.busy || !senha}>{state.busy ? 'Excluindo…' : 'Excluir para sempre'}</button>
        <button type="button" className="btn btn-ghost" onClick={() => { setOpen(false); setSenha(''); }}>Voltar</button>
        {state.error && <span className="form-error" role="alert">{state.error}</span>}
      </div>
    </form>
  );
}

const monthYear = (iso) =>
  new Date(iso).toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' }).replace(' de ', ' ');

const PANELS = { pedidos: Pedidos, favoritos: Favoritos, atendimento: Atendimento, enderecos: Enderecos, dados: Dados };

export default function Perfil() {
  const { count } = useCart();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const tab = PANELS[params.get('aba')] ? params.get('aba') : 'pedidos';
  const setTab = (id) => setParams(id === 'pedidos' ? {} : { aba: id }, { replace: true });

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };
  const orders = useOrders();
  const Panel = PANELS[tab];

  return (
    <>
      <header className="site-header container">
        <Logo />
        <nav className="header-actions" aria-label="Atalhos">
          <Link to="/produtos" className="btn btn-ghost">Produtos</Link>
          <Link to="/carrinho" className="btn btn-primary">Carrinho · {count}</Link>
        </nav>
      </header>

      <main className="container profile">
        <section className="greeting">
          <svg className="greeting-yarn" viewBox="0 0 1200 200" preserveAspectRatio="none" aria-hidden="true">
            <YarnPath color="lilac" width={10} shine={false} d="M620 210 C700 120 820 190 900 110 S1040 20 1210 60" />
          </svg>
          <div className="greeting-avatar" aria-hidden="true">{initialOf(user)}</div>
          <div className="greeting-text">
            <h1>Oi, {user.name.split(' ')[0]}!</h1>
            <p className="muted">Cliente desde {monthYear(user.createdAt)}{orders.status === 'ready' ? ` · ${orders.orders.length} ${orders.orders.length === 1 ? 'pedido' : 'pedidos'}` : ''}</p>
          </div>
          <Doodle kind="cowHappy" size={120} className="greeting-cow" />
        </section>

        <div className="profile-layout">
          <nav className="card profile-menu" aria-label="Minha conta">
            {MENU.map((m) => (
              <button
                key={m.id}
                type="button"
                className={`menu-item${tab === m.id ? ' is-active' : ''}`}
                aria-current={tab === m.id ? 'page' : undefined}
                onClick={() => setTab(m.id)}
              >
                <span className="dot" style={{ background: m.dot }} />
                {m.label}
              </button>
            ))}
            {user.role === 'produtora' && (
              <Link to="/produtora" className="menu-item maker-link">
                <span className="dot" style={{ background: 'var(--wine)' }} />
                Área da produtora
              </Link>
            )}
            {user.admin && (
              <Link to="/admin" className="menu-item maker-link">
                <span className="dot" style={{ background: 'var(--brown)' }} />
                Administração
              </Link>
            )}
            <button type="button" className="menu-item logout" onClick={handleLogout}>Sair</button>
          </nav>

          <div className="profile-panel">
            <Panel orders={orders} />
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
