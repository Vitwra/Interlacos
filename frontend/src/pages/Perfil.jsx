import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { useProducts } from '../context/ProductsContext';
import { Link, useNavigate } from 'react-router-dom';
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
  { id: 'receitas', label: 'Receitas salvas', dot: 'var(--yarn-lilac)' },
  { id: 'enderecos', label: 'Endereços', dot: 'var(--yarn-sage)' },
  { id: 'dados', label: 'Dados da conta', dot: '#9FC3D6' },
];

// status do pedido na API: 1 recebido · 2 em preparo · 3 a caminho · 4 entregue
const STATUS = {
  1: { label: 'Recebido', chip: 'var(--pink)', color: 'pink', pct: 6 },
  2: { label: 'Em preparo', chip: 'var(--butter)', color: 'butter', pct: 38 },
  3: { label: 'A caminho', chip: 'var(--sky)', color: 'lilac', pct: 63 },
  4: { label: 'Entregue', chip: 'var(--sage)', color: 'sage', pct: 100 },
};

const FAVORITE_IDS = ['b1', 'l2', 'h2'];

const shortDate = (iso) =>
  new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' }).replace(/ de /g, ' ');

/** "Bolsa Bunny", "Biscoito de nata (2) e mais 1 item"… */
function describe(items) {
  const first = `${items[0].name}${items[0].qtd > 1 ? ` (${items[0].qtd})` : ''}`;
  const rest = items.length - 1;
  if (rest === 0) return first;
  return `${first} e mais ${rest} ${rest === 1 ? 'item' : 'itens'}`;
}

/** Pedidos do usuário logado, vindos da API. */
function useOrders() {
  const { token } = useAuth();
  const [state, setState] = useState({ status: 'loading', orders: [], error: '' });

  const load = useCallback(() => {
    setState((s) => ({ ...s, status: 'loading' }));
    api('/pedidos', { token })
      .then((orders) => setState({ status: 'ready', orders, error: '' }))
      .catch((err) => setState({ status: 'error', orders: [], error: err.message }));
  }, [token]);

  useEffect(() => { load(); }, [load]);
  return { ...state, reload: load };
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
              <span className="price">{formatBRL(o.total)}</span>
            </div>
            <p className="muted small">{shortDate(o.createdAt)} · {makers} · {o.delivery === 'retirada' ? 'retirada' : 'entrega'}</p>
            <YarnProgress value={s.pct} color={s.color} />
            <div className="order-steps"><span>Recebido</span><span>Em preparo</span><span>A caminho</span><span>Entregue</span></div>
            <div className="order-foot">
              <span className="chip" style={{ background: s.chip, color: 'var(--ink)' }}>{s.label}</span>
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
  const FAVORITES = FAVORITE_IDS.map(getProduct).filter(Boolean);
  return (
    <>
      <h2 className="panel-title">Favoritos</h2>
      <div className="fav-grid">
        {FAVORITES.map((p) => (
          <Link to="/produtos" className="card fav" key={p.id}>
            <span className="fav-thumb" style={{ background: p.bg }}><Doodle kind={p.kind} size="50%" /></span>
            <span className="fav-name">{p.name}</span>
            <span className="price">{formatBRL(p.price)}</span>
          </Link>
        ))}
      </div>
    </>
  );
}

function Receitas() {
  return (
    <>
      <h2 className="panel-title">Receitas salvas</h2>
      <article className="recipe" style={{ background: 'var(--lilac)' }}>
        <h3>Colete de lã de alpaca</h3>
        <p>3 novelos de lã de alpaca… · por Zenilda Ferreira</p>
      </article>
      <article className="recipe" style={{ background: 'var(--sage)' }}>
        <h3>Encontro semanal de crochê</h3>
        <p>Aviso para moradores de João Monlevade · por Marlei Pereira</p>
      </article>
      <Link to="/#comunidade" className="more-link">Ver mais na comunidade →</Link>
    </>
  );
}

function Enderecos() {
  return (
    <>
      <h2 className="panel-title">Endereços</h2>
      <div className="card">
        <span className="chip" style={{ background: 'var(--butter)' }}>Principal</span>
        <p className="address">Rua do exemplo, 123 · Centro<br />João Monlevade, MG</p>
      </div>
      <button type="button" className="add-dashed">+ Adicionar endereço</button>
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
    </>
  );
}

const monthYear = (iso) =>
  new Date(iso).toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' }).replace(' de ', ' ');

const PANELS = { pedidos: Pedidos, favoritos: Favoritos, receitas: Receitas, enderecos: Enderecos, dados: Dados };

export default function Perfil() {
  const { count } = useCart();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState('pedidos');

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
            <p className="muted">Cliente desde {monthYear(user.createdAt)} · {orders.status === 'ready' ? `${orders.orders.length} ${orders.orders.length === 1 ? 'pedido' : 'pedidos'} · ` : ''}2 receitas salvas</p>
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
            <button type="button" className="menu-item logout" onClick={handleLogout}>Sair</button>
          </nav>

          <div className="profile-panel">
            <Panel orders={orders} />
            {['favoritos', 'receitas', 'enderecos'].includes(tab) && <p className="sample-note">Esta parte ainda é de exemplo.</p>}
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
