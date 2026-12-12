import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Logo, CartIcon, AccountLink } from '../components/Header';
import ProductCard from '../components/ProductCard';
import Doodle from '../components/Doodle';
import { YarnUnderline } from '../components/Yarn';
import Footer from '../components/Footer';
import { useCart } from '../context/CartContext';
import { CATEGORIES } from '../data/products';
import { filterProducts, paginate, PAGE_SIZE } from '../data/catalog';
import { fairLabel, fairWhen } from '../data/pickup';
import { useProducts } from '../context/ProductsContext';
import LoadState from '../components/LoadState';
import MakerProfile from '../components/MakerProfile';
import './Catalogo.css';

// cor do fio que marca a aba atual: uma para cada categoria
const TAB_COLORS = ['pink', 'lilac', 'sage', 'butter'];

export default function Catalogo() {
  const { count } = useCart();
  const { products, fairs, status } = useProducts();
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState('');
  const [highlighted, setHighlighted] = useState(null);

  const category = CATEGORIES.some((c) => c.id === params.get('categoria')) ? params.get('categoria') : 'todos';
  const maker = params.get('produtora');
  const fair = fairs.find((f) => f.id === params.get('feira')) ?? null;
  const current = CATEGORIES.find((c) => c.id === category);

  const list = useMemo(
    () => filterProducts(products, { query, category, maker, fair }),
    [products, category, query, maker, fair],
  );

  // contagem das abas: os mesmos filtros da lista, menos a categoria
  const pool = useMemo(() => filterProducts(products, { query, maker, fair }), [products, query, maker, fair]);

  // paginação (RF10): volta à primeira página quando muda o que se procura
  const [pages, setPages] = useState(1);
  useEffect(() => setPages(1), [category, query, maker, fair]);
  const { visible, remaining } = paginate(list, pages);

  // troca um filtro da URL e mantém os outros
  const setFilter = (key, value) => {
    const next = new URLSearchParams(params);
    if (value && value !== 'todos') next.set(key, value); else next.delete(key);
    setParams(next);
  };
  const pick = (id) => setFilter('categoria', id);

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
          {fair && <> para retirar em <b>{fair.nome}</b></>}
        </p>
        {maker && (
          <button type="button" className="link-btn" onClick={() => setFilter('produtora', null)}>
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

        {fairs.length > 0 && (
          <div className="catalog-filters">
            <label htmlFor="filtro-feira">Retirar na feira</label>
            <select id="filtro-feira" className="input" value={fair?.id ?? ''} onChange={(e) => setFilter('feira', e.target.value)}>
              <option value="">Qualquer feira ou forma de receber</option>
              {fairs.map((f) => <option key={f.id} value={f.id}>{fairLabel(f.tipo)}: {f.nome} · {fairWhen(f)}</option>)}
            </select>
          </div>
        )}

        {status !== 'ready' ? (
          <LoadState />
        ) : list.length === 0 ? (
          <div className="empty">
            <Doodle kind="cow" size={120} />
            <p className="empty-title">Nada por aqui… ainda!</p>
            <p className="muted">{fair ? 'Nenhuma produtora desta feira tem produtos assim. Tente outra feira.' : 'Tente outra palavra ou outra categoria.'}</p>
          </div>
        ) : (
          <>
          <div className="product-grid catalog-grid">
            {visible.map((p) => (
              <ProductCard
                key={p.id}
                product={p}
                highlighted={highlighted === p.id}
                onHighlight={() => setHighlighted(highlighted === p.id ? null : p.id)}
              />
            ))}
          </div>
          {remaining > 0 && (
            <div className="catalog-more">
              <p className="muted small">Mostrando {visible.length} de {list.length}</p>
              <button type="button" className="btn btn-ghost" onClick={() => setPages(pages + 1)}>
                Mostrar mais {Math.min(remaining, PAGE_SIZE)} {remaining === 1 ? 'produto' : 'produtos'}
              </button>
            </div>
          )}
          </>
        )}
      </main>
      <Footer />
    </>
  );
}
