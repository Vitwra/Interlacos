import { useCallback, useEffect, useState } from 'react';
import Doodle from './Doodle';
import ProductArt from './ProductArt';
import { resizeImage } from '../resizeImage';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import { useProducts } from '../context/ProductsContext';
import { CATEGORIES, formatBRL } from '../data/products';

// Mesmas opções que o backend aceita (backend/src/data/seed.js).
const KINDS = [
  { id: 'bag', label: 'Bolsa' }, { id: 'scarf', label: 'Cachecol' }, { id: 'yarn', label: 'Novelo' },
  { id: 'cheese', label: 'Queijo' }, { id: 'jar', label: 'Pote' }, { id: 'cookie', label: 'Biscoito' },
  { id: 'ring', label: 'Rosquinha' }, { id: 'berry', label: 'Morango' }, { id: 'carrot', label: 'Verduras' },
];
const COLORS = ['#CFE3EE', '#F6CCD8', '#DCCBF0', '#F8D5C2', '#CFE0CC', '#EFE6F8', '#F7E7B0', '#F3D9B1', '#FBE6EC'];
const DEFAULT_KIND = { bolsas: 'bag', roupas: 'scarf', itens: 'yarn', laticinios: 'cheese', quitandas: 'cookie', horti: 'carrot' };
const CRAFT = ['bolsas', 'roupas', 'itens'];

const EMPTY = { name: '', desc: '', category: 'laticinios', price: '', stock: '1', perishable: false, kind: 'cheese', bg: COLORS[6], active: true };

/** "27,50", "27.50" e "1.250,00" → número. Com vírgula, o ponto é separador de milhar. */
const parsePrice = (text) => {
  const t = String(text).trim().replace(/^R\$\s*/, '');
  return Number(t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t);
};
const priceText = (n) => n.toFixed(2).replace('.', ',');

function ProductForm({ initial, onSave, onCancel }) {
  const [form, setForm] = useState(initial ? { ...initial, price: priceText(initial.price), stock: String(initial.stock) } : EMPTY);
  const [kindTouched, setKindTouched] = useState(!!initial);
  // photo: { file, url } para uma foto nova escolhida; removePhoto: apagar a atual ao salvar
  const [photo, setPhoto] = useState(null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const shownPhoto = photo?.url ?? (removePhoto ? null : initial?.photo ?? null);

  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo.url); }, [photo]);

  const pickPhoto = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // deixa escolher o mesmo arquivo de novo
    if (!file) return;
    setPhotoBusy(true);
    setState((s) => ({ ...s, error: '' }));
    try {
      const blob = await resizeImage(file);
      setPhoto({ file: blob, url: URL.createObjectURL(blob) });
      setRemovePhoto(false);
    } catch (err) {
      setState((s) => ({ ...s, error: err.message }));
    } finally {
      setPhotoBusy(false);
    }
  };
  const [state, setState] = useState({ busy: false, error: '' });

  const set = (field, value) => setForm((f) => ({ ...f, [field]: value }));
  const setCategory = (category) => setForm((f) => ({
    ...f,
    category,
    kind: kindTouched ? f.kind : DEFAULT_KIND[category], // sugere o desenho até a pessoa escolher um
  }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    const price = parsePrice(form.price);
    const stock = Number(form.stock);
    if (form.name.trim().length < 2) return setState({ busy: false, error: 'Dê um nome ao produto.' });
    if (!(price > 0)) return setState({ busy: false, error: 'Informe um preço maior que zero, ex.: 27,50.' });
    if (!Number.isInteger(stock) || stock < 0) return setState({ busy: false, error: 'O estoque precisa ser um número inteiro, ex.: 10.' });

    setState({ busy: true, error: '' });
    try {
      await onSave({
        name: form.name, desc: form.desc, category: form.category, price, stock,
        perishable: form.perishable, kind: form.kind, bg: form.bg, active: form.active,
      }, { file: photo?.file ?? null, remove: removePhoto });
    } catch (err) {
      setState({ busy: false, error: err.message });
    }
  };

  const previewPrice = parsePrice(form.price);

  return (
    <form className="card product-form" onSubmit={handleSubmit} noValidate>
      <div className="product-form-fields">
        <div className="field wide">
          <label htmlFor="pf-name">Nome</label>
          <input id="pf-name" className="input" value={form.name} onChange={(e) => set('name', e.target.value)} maxLength={60} placeholder="Ex.: Requeijão de corte" />
        </div>
        <div className="field wide">
          <label htmlFor="pf-desc">Descrição curta</label>
          <input id="pf-desc" className="input" value={form.desc} onChange={(e) => set('desc', e.target.value)} maxLength={80} placeholder="Ex.: Peça de 400 g" />
        </div>
        <div className="field">
          <label htmlFor="pf-cat">Categoria</label>
          <select id="pf-cat" className="input" value={form.category} onChange={(e) => setCategory(e.target.value)}>
            {CATEGORIES.filter((c) => c.id !== 'todos').map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="pf-price">Preço (R$)</label>
          <input id="pf-price" className="input" inputMode="decimal" value={form.price} onChange={(e) => set('price', e.target.value)} placeholder="27,50" />
        </div>
        <div className="field">
          <label htmlFor="pf-stock">Estoque</label>
          <input id="pf-stock" className="input" type="number" min="0" step="1" value={form.stock} onChange={(e) => set('stock', e.target.value)} />
        </div>
        <label className="check">
          <input type="checkbox" checked={form.perishable} onChange={(e) => set('perishable', e.target.checked)} /> Perecível
        </label>

        <fieldset className="picker wide">
          <legend>Foto <span className="muted small">(opcional; sem foto, aparece o desenho)</span></legend>
          <div className="photo-row">
            <label className={`btn btn-soft photo-pick${photoBusy ? ' is-busy' : ''}`}>
              <input type="file" accept="image/jpeg,image/png,image/webp,image/*" onChange={pickPhoto} className="sr-only" disabled={photoBusy} />
              {photoBusy ? 'Preparando…' : shownPhoto ? 'Trocar foto' : 'Escolher foto'}
            </label>
            {shownPhoto && (
              <button type="button" className="link-btn danger" onClick={() => { setPhoto(null); setRemovePhoto(!!initial?.photo); }}>
                Remover foto
              </button>
            )}
            {photo && <span className="muted small">Será enviada ao salvar.</span>}
          </div>
        </fieldset>
        <fieldset className="picker wide">
          <legend>Desenho {shownPhoto && <span className="muted small">(usado se a foto for removida)</span>}</legend>
          <div className="picker-row">
            {KINDS.map((k) => (
              <label key={k.id} className={`pick-kind${form.kind === k.id ? ' is-on' : ''}`} title={k.label}>
                <input type="radio" name="kind" value={k.id} checked={form.kind === k.id} onChange={() => { set('kind', k.id); setKindTouched(true); }} className="sr-only" />
                <Doodle kind={k.id} size={40} />
                <span className="sr-only">{k.label}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className="picker wide">
          <legend>Cor de fundo</legend>
          <div className="picker-row">
            {COLORS.map((c, i) => (
              <label key={c} className={`pick-color${form.bg === c ? ' is-on' : ''}`} style={{ background: c }}>
                <input type="radio" name="bg" value={c} checked={form.bg === c} onChange={() => set('bg', c)} className="sr-only" />
                <span className="sr-only">Cor {i + 1}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <label className="check wide">
          <input type="checkbox" checked={form.active} onChange={(e) => set('active', e.target.checked)} /> À venda na loja
        </label>
        {state.error && <p className="form-error wide" role="alert">{state.error}</p>}
        <div className="data-actions">
          <button type="submit" className="btn btn-primary" disabled={state.busy}>
            {state.busy ? 'Salvando…' : initial ? 'Salvar produto' : 'Cadastrar produto'}
          </button>
          <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancelar</button>
        </div>
      </div>

      {/* prévia de como o card aparece na loja */}
      <div className="product-preview" aria-hidden="true">
        <p className="muted small">Assim aparece na loja</p>
        <div className="product-thumb" style={{ background: form.bg }}>
          <span className="chip product-tag">{CRAFT.includes(form.category) ? 'Feito à mão' : 'Da roça'}</span>
          <ProductArt product={{ kind: form.kind, name: form.name || 'Prévia' }} photo={shownPhoto} size="56%" />
        </div>
        <h3 className="product-name">{form.name || 'Nome do produto'}</h3>
        <p className="product-desc">{form.desc || 'Descrição curta'}</p>
        <span className="price">{previewPrice > 0 ? formatBRL(previewPrice) : 'R$ —'}</span>
      </div>
    </form>
  );
}

/** Aba "Meus produtos" da área da produtora. */
export default function MakerProducts() {
  const { token } = useAuth();
  const { reload: reloadCatalog } = useProducts();
  const [data, setData] = useState({ status: 'loading', products: [], error: '' });
  const [editing, setEditing] = useState(null); // null · 'novo' · id
  const [rowError, setRowError] = useState('');

  const load = useCallback(() => {
    api('/produtora/produtos', { token })
      .then((products) => setData({ status: 'ready', products, error: '' }))
      .catch((err) => setData({ status: 'error', products: [], error: err.message }));
  }, [token]);
  useEffect(() => { load(); }, [load]);

  const put = (product) => setData((d) => ({
    ...d,
    products: d.products.some((p) => p.id === product.id)
      ? d.products.map((p) => (p.id === product.id ? product : p))
      : [...d.products, product],
  }));

  const save = async (id, fields, photoChange = {}) => {
    let product = id
      ? await api(`/produtora/produtos/${id}`, { method: 'PUT', token, body: fields })
      : await api('/produtora/produtos', { method: 'POST', token, body: fields });
    put(product);
    setEditing(null); // os dados já foram salvos; um erro na foto não pode duplicar o produto
    setRowError('');
    try {
      if (photoChange.file) product = await api(`/produtora/produtos/${product.id}/foto`, { method: 'PUT', token, body: photoChange.file });
      else if (photoChange.remove) product = await api(`/produtora/produtos/${product.id}/foto`, { method: 'DELETE', token });
      put(product);
    } catch (err) {
      setRowError(`${product.name} foi salvo, mas a foto não: ${err.message} Tente de novo em "Editar".`);
    }
    reloadCatalog(); // a loja passa a mostrar a mudança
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
              {p.stock === 0 ? 'Esgotado' : `${p.stock} em estoque`}
            </span>
          </div>
          <span className="chip" style={{ background: p.active === false ? 'var(--line-soft)' : 'var(--sage)' }}>
            {p.active === false ? 'Pausado' : 'À venda'}
          </span>
          <div className="maker-product-actions">
            <button type="button" className="link-btn" onClick={() => setEditing(p.id)}>Editar</button>
            <button type="button" className="link-btn" onClick={() => toggleActive(p)}>{p.active === false ? 'Voltar a vender' : 'Pausar'}</button>
          </div>
        </article>
      )))}
    </div>
  );
}
