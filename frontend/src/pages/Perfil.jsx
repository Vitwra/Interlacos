import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Logo } from '../components/Header';
import Doodle from '../components/Doodle';
import { YarnPath, YarnProgress } from '../components/Yarn';
import Footer from '../components/Footer';
import { useCart } from '../context/CartContext';
import { PRODUCTS, formatBRL } from '../data/products';
import './Perfil.css';

const MENU = [
  { id: 'pedidos', label: 'Meus pedidos', dot: 'var(--yarn-pink)' },
  { id: 'favoritos', label: 'Favoritos', dot: 'var(--yarn-butter)' },
  { id: 'receitas', label: 'Receitas salvas', dot: 'var(--yarn-lilac)' },
  { id: 'enderecos', label: 'Endereços', dot: 'var(--yarn-sage)' },
  { id: 'dados', label: 'Dados da conta', dot: '#9FC3D6' },
];

// Pedidos de exemplo. step: 1 recebido · 2 em preparo · 3 a caminho · 4 entregue
const ORDERS = [
  { code: '#1042', what: 'Bolsa Bunny', date: '28 nov. 2026', maker: 'Ateliê Interlaços', total: 100, step: 2, reorder: ['b1'] },
  { code: '#1039', what: 'Queijo e doce de leite', date: '21 nov. 2026', maker: 'Sítio Boa Vista', total: 68, step: 3, reorder: ['l1', 'l2'] },
  { code: '#1031', what: 'Biscoito de nata (2)', date: '09 nov. 2026', maker: 'Quitandas da Lúcia', total: 36, step: 4, reorder: ['q1'] },
];
const STATUS = {
  1: { label: 'Recebido', chip: 'var(--pink)', color: 'pink', pct: 6 },
  2: { label: 'Em preparo', chip: 'var(--butter)', color: 'butter', pct: 38 },
  3: { label: 'A caminho', chip: 'var(--sky)', color: 'lilac', pct: 63 },
  4: { label: 'Entregue', chip: 'var(--sage)', color: 'sage', pct: 100 },
};

const FAVORITES = ['b1', 'l2', 'h2'].map((id) => PRODUCTS.find((p) => p.id === id));

function Pedidos() {
  const { add, count } = useCart();
  const [reordered, setReordered] = useState(null);
  return (
    <>
      <h2 className="panel-title">Meus pedidos</h2>
      {ORDERS.map((o) => {
        const s = STATUS[o.step];
        return (
          <article className="card order" key={o.code}>
            <div className="order-head">
              <h3>Pedido {o.code} · {o.what}</h3>
              <span className="price">{formatBRL(o.total)}</span>
            </div>
            <p className="muted small">{o.date} · {o.maker}</p>
            <YarnProgress value={s.pct} color={s.color} />
            <div className="order-steps"><span>Recebido</span><span>Em preparo</span><span>A caminho</span><span>Entregue</span></div>
            <div className="order-foot">
              <span className="chip" style={{ background: s.chip, color: 'var(--ink)' }}>{s.label}</span>
              {o.step === 4 && (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => { o.reorder.forEach(add); setReordered(o.code); }}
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
  const [saved, setSaved] = useState(false);
  return (
    <>
      <h2 className="panel-title">Dados da conta</h2>
      <form className="card data-form" onSubmit={(e) => { e.preventDefault(); setSaved(true); }}>
        <div className="field"><label htmlFor="pn">Nome</label><input id="pn" className="input" defaultValue="Vitor" autoComplete="name" /></div>
        <div className="field"><label htmlFor="pe">E-mail</label><input id="pe" type="email" className="input" placeholder="voce@email.com" autoComplete="email" /></div>
        <div className="field"><label htmlFor="pt">Celular</label><input id="pt" type="tel" className="input" placeholder="(00) 9 0000-0000" autoComplete="tel" /></div>
        <div className="data-actions">
          <button type="submit" className="btn btn-primary">Salvar alterações</button>
          {saved && <span className="saved" role="status">Alterações salvas!</span>}
        </div>
      </form>
    </>
  );
}

const PANELS = { pedidos: Pedidos, favoritos: Favoritos, receitas: Receitas, enderecos: Enderecos, dados: Dados };

export default function Perfil() {
  const { count } = useCart();
  const [tab, setTab] = useState('pedidos');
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
          <div className="greeting-avatar">V</div>
          <div className="greeting-text">
            <h1>Oi, Vitor!</h1>
            <p className="muted">Cliente desde jan. 2026 · {ORDERS.length} pedidos · 2 receitas salvas</p>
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
            <Link to="/login" className="menu-item logout">Sair</Link>
          </nav>

          <div className="profile-panel">
            <Panel />
            <p className="sample-note">Pedidos e dados de exemplo.</p>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
