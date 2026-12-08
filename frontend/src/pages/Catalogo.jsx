import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Logo, CartIcon, AccountLink } from '../components/Header';
import ProductCard from '../components/ProductCard';
import Doodle from '../components/Doodle';
import { YarnUnderline } from '../components/Yarn';
import Footer from '../components/Footer';
import { useCart } from '../context/CartContext';
import { CATEGORIES, normalize } from '../data/products';
import { useProducts } from '../context/ProductsContext';
import LoadState from '../components/LoadState';
import MakerProfile from '../components/MakerProfile';
import './Catalogo.css';

// cor do fio que marca a aba atual: uma para cada categoria
const TAB_COLORS = ['pink', 'lilac', 'sage', 'butter'];

export default function Catalogo() {
  const { count } = useCart();
  const { products, status } = useProducts();
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState('');
  const [highlighted, setHighlighted] = useState(null);

  const category = CATEGORIES.some((c) => c.id === params.get('categoria')) ? params.get('categoria') : 'todos';
  const maker = params.get('produtora');
  const current = CATEGORIES.find((c) => c.id === category);

  const list = useMemo(() => {
    const q = normalize(query.trim());
    return products
      .filter((p) =>
        (category === 'todos' || p.category === category) &&
        (!maker || p.maker === maker) &&
        (!q || normalize(`${p.name} ${p.desc} ${p.maker}`).includes(q)))
      .sort((a, b) => (a.stock === 0) - (b.stock === 0)); // esgotados no fim, sem mudar a ordem dos outros
  }, [products, category, query, maker]);

  // contagem das abas: só os produtos da produtora escolhida (e da busca), como a lista
  const pool = useMemo(() => {
    const q = normalize(query.trim());
    return products.filter((p) => (!maker || p.maker === maker) && (!q || normalize(`${p.name} ${p.desc} ${p.maker}`).includes(q)));
  }, [products, query, maker]);

  const pick = (id) => setParams({ ...(id === 'todos' ? {} : { categoria: id }), ...(maker ? { produtora: maker } : {}) });

  return (
    <>
      <header className="site-header container catalog-header">
        <Logo />
        <div className="search">
          <label htmlFor="busca" className="sr-only">Buscar produtos</label>
          <svg viewBox="0 0 24 24" className="icon" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
          <input
            id="busca"
            type="search"
            className="input"
            placeholder="Buscar bolsa, queijo, biscoito…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className="header-actions">
          <Link to="/carrinho" className="btn btn-primary"><CartIcon /> Carrinho · {count}</Link>
          <AccountLink />
        </div>
      </header>

      <main className="container catalog">
        <h1 className="catalog-title">{category === 'todos' ? 'Todos os produtos' : current.label}</h1>
        <p className="muted">
          {list.length} {list.length === 1 ? 'produto' : 'produtos'} {maker ? <>de <b>{maker}</b></> : 'de pequenas produtoras da região'}
        </p>
        {maker && (
          <button type="button" className="link-btn" onClick={() => setParams(category === 'todos' ? {} : { categoria: category })}>
            Ver produtos de todas as produtoras
          </button>
        )}
        {maker && <MakerProfile name={maker} />}

        <div className="tabs" role="tablist" aria-label="Categorias">
          {CATEGORIES.map((c, i) => {
            const active = c.id === category;
            const n = c.id === 'todos' ? pool.length : pool.filter((p) => p.category === c.id).length;
            return (
              <button
                key={c.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={`tab${active ? ' is-active' : ''}`}
                onClick={() => pick(c.id)}
              >
                {c.label} <span className="tab-count">{n}</span>
                {active && <YarnUnderline color={TAB_COLORS[i % TAB_COLORS.length]} />}
              </button>
            );
          })}
        </div>

        {status !== 'ready' ? (
          <LoadState />
        ) : list.length === 0 ? (
          <div className="empty">
            <Doodle kind="cow" size={120} />
            <p className="empty-title">Nada por aqui… ainda!</p>
            <p className="muted">Tente outra palavra ou outra categoria.</p>
          </div>
        ) : (
          <div className="product-grid catalog-grid">
            {list.map((p) => (
              <ProductCard
                key={p.id}
                product={p}
                highlighted={highlighted === p.id}
                onHighlight={() => setHighlighted(highlighted === p.id ? null : p.id)}
              />
            ))}
          </div>
        )}
      </main>
      <Footer />
    </>
  );
}
