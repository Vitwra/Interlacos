import { useCallback, useEffect, useState } from 'react';
import ProductArt from './ProductArt';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import { useProducts } from '../context/ProductsContext';
import { formatBRL } from '../data/products';
import ProductForm from './produtora/ProductForm';
import { SaleForm, SalesHistory, NextFair } from './produtora/OffSiteSales';

/** Aba "Meus produtos" da área da produtora. */
export default function MakerProducts() {
  const { user, sessionId } = useAuth();
  const { reload: reloadCatalog, fairsOf } = useProducts();
  const [data, setData] = useState({ status: 'loading', products: [], error: '' });
  const [editing, setEditing] = useState(null); // null · 'novo' · id
  const [selling, setSelling] = useState(null); // id do produto com o formulário "Vendi fora do site"
  const [sales, setSales] = useState([]);
  const [rowError, setRowError] = useState('');
  const fairs = fairsOf(user?.maker);

  const load = useCallback(() => {
    api('/produtora/produtos')
      .then((products) => setData({ status: 'ready', products, error: '' }))
      .catch((err) => setData({ status: 'error', products: [], error: err.message }));
    api('/produtora/vendas').then(setSales).catch(() => setSales([]));
  }, [sessionId]);
  useEffect(() => { load(); }, [load]);

  const put = (product) => setData((d) => ({
    ...d,
    products: d.products.some((p) => p.id === product.id)
      ? d.products.map((p) => (p.id === product.id ? product : p))
      : [...d.products, product],
  }));

  const save = async (id, fields, photoChange = {}) => {
    let product = id
      ? await api(`/produtora/produtos/${id}`, { method: 'PUT', body: fields })
      : await api('/produtora/produtos', { method: 'POST', body: fields });
    put(product);
    setEditing(null); // os dados já foram salvos; um erro na foto não pode duplicar o produto
    setRowError('');
    try {
      if (photoChange.file) product = await api(`/produtora/produtos/${product.id}/foto`, { method: 'PUT', body: photoChange.file });
      else if (photoChange.remove) product = await api(`/produtora/produtos/${product.id}/foto`, { method: 'DELETE' });
      put(product);
    } catch (err) {
      setRowError(`${product.name} foi salvo, mas a foto não: ${err.message} Tente de novo em "Editar".`);
    }
    reloadCatalog(); // a loja passa a mostrar a mudança
  };

  const sold = ({ venda, produto }) => {
    put(produto);
    setSales((list) => [venda, ...list]);
    setSelling(null);
    reloadCatalog();
  };
  const undoSale = async (sale) => {
    setRowError('');
    try {
      const { produto } = await api(`/produtora/vendas/${sale.id}`, { method: 'DELETE' });
      if (produto) put(produto);
      setSales((list) => list.filter((s) => s.id !== sale.id));
      reloadCatalog();
    } catch (err) {
      setRowError(err.message);
    }
  };

  const toggleActive = async (p) => {
    setRowError('');
    try { await save(p.id, { active: p.active === false }); } catch (err) { setRowError(err.message); }
  };

  if (data.status === 'loading') return <p className="muted" role="status">Buscando seus produtos…</p>;
  if (data.status === 'error') {
    return (
      <div className="card order-empty" role="alert">
        <p>{data.error}</p>
        <button type="button" className="btn btn-primary" onClick={load}>Tentar de novo</button>
      </div>
    );
  }

  return (
    <div className="maker-list">
      {fairs[0] && <NextFair fair={fairs[0]} products={data.products} />}
      {editing === 'novo' ? (
        <ProductForm onSave={(f, ph) => save(null, f, ph)} onCancel={() => setEditing(null)} />
      ) : (
        <button type="button" className="add-dashed" onClick={() => setEditing('novo')}>+ Cadastrar produto</button>
      )}
      {rowError && <p className="form-error" role="alert">{rowError}</p>}
      {data.products.length === 0 && editing !== 'novo' && (
        <p className="muted">Você ainda não tem produtos. Cadastre o primeiro!</p>
      )}

      {data.products.map((p) => (editing === p.id ? (
        <ProductForm key={p.id} initial={p} onSave={(f, ph) => save(p.id, f, ph)} onCancel={() => setEditing(null)} />
      ) : (
        <article key={p.id} className={`card maker-product${p.active === false ? ' is-paused' : ''}`}>
          <span className="maker-product-thumb" style={{ background: p.bg }}><ProductArt product={p} size={52} /></span>
          <div className="maker-product-info">
            <h3>{p.name}</h3>
            <p className="muted small">{p.desc}{p.perishable ? ' · perecível' : ''}</p>
          </div>
          <div className="maker-product-nums">
            <span className="price">{formatBRL(p.price)}</span>
            <span className={`small stock${p.stock === 0 ? ' is-out' : p.stock <= 3 ? ' is-low' : ''}`}>
              {p.stock === 0 ? 'Esgotado no site' : `${p.stock} no site`}
            </span>
          </div>
          <p className="stock-detail muted small">
            {p.guardadoPedidos > 0 && <>{p.guardadoPedidos} guardado{p.guardadoPedidos > 1 ? 's' : ''} para pedidos · </>}
            Vendidos: {p.vendidoSite ?? 0} no site, {p.vendidoFora ?? 0} fora
          </p>
          <span className="chip" style={{ background: p.active === false ? 'var(--line-soft)' : 'var(--sage)' }}>
            {p.active === false ? 'Pausado' : 'À venda'}
          </span>
          <div className="maker-product-actions">
            <button type="button" className="link-btn" onClick={() => setEditing(p.id)}>Editar</button>
            <button type="button" className="link-btn" onClick={() => toggleActive(p)}>{p.active === false ? 'Voltar a vender' : 'Pausar'}</button>
            {p.stock > 0 && selling !== p.id && (
              <button type="button" className="link-btn" onClick={() => setSelling(p.id)}>Vendi fora do site</button>
            )}
          </div>
          {selling === p.id && <SaleForm product={p} fairs={fairs} onDone={sold} onCancel={() => setSelling(null)} />}
        </article>
      )))}
      <SalesHistory sales={sales} onUndo={undoSale} />
    </div>
  );
}
