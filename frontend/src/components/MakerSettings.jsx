import { useEffect, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import { useProducts } from '../context/ProductsContext';
import { Link } from 'react-router-dom';
import { PICKUP_TYPES, fairLabel, fairWhen } from '../data/pickup';
import PlaceIcon from './PlaceIcon';

const NEW_POINT = { tipo: 'casa', nome: '', endereco: '', quando: '' };
const priceText = (n) => (n ? n.toFixed(2).replace('.', ',') : '');
const parsePrice = (t) => {
  const s = String(t).trim();
  return s === '' ? 0 : Number(s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s);
};

/** Aba "Entrega e retirada" da área da produtora. */
export default function MakerSettings() {
  const { token, user } = useAuth();
  const { reload: reloadCatalog, fairs } = useProducts();
  const [fairError, setFairError] = useState('');

  const toggleFair = async (fair, vou) => {
    setFairError('');
    try {
      await api(`/feiras/${fair.id}/participar`, { method: 'POST', token, body: { vou } });
      reloadCatalog();
    } catch (err) { setFairError(err.message); }
  };
  const [form, setForm] = useState(null);
  const [state, setState] = useState({ busy: false, error: '', saved: false, loadError: '' });

  useEffect(() => {
    api('/produtora/perfil', { token })
      .then((p) => setForm({ ...p, taxaTexto: priceText(p.taxaEntrega) }))
      .catch((err) => setState((s) => ({ ...s, loadError: err.message })));
  }, [token]);

  if (state.loadError) return <p className="form-error" role="alert">{state.loadError}</p>;
  if (!form) return <p className="muted" role="status">Carregando…</p>;

  const set = (changes) => { setForm((f) => ({ ...f, ...changes })); setState((s) => ({ ...s, saved: false })); };
  const setPoint = (i, changes) => set({ pontos: form.pontos.map((p, j) => (j === i ? { ...p, ...changes } : p)) });

  const save = async (e) => {
    e.preventDefault();
    const taxa = parsePrice(form.taxaTexto);
    if (form.fazEntrega && !(taxa >= 0)) return setState((s) => ({ ...s, error: 'Taxa inválida. Ex.: 8,00 (ou deixe vazio para grátis).' }));
    setState((s) => ({ ...s, busy: true, error: '', saved: false }));
    try {
      const saved = await api('/produtora/perfil', {
        method: 'PUT', token,
        body: { nota: form.nota, fazEntrega: form.fazEntrega, taxaEntrega: taxa, areaEntrega: form.areaEntrega, pontos: form.pontos },
      });
      setForm({ ...saved, taxaTexto: priceText(saved.taxaEntrega) });
      setState((s) => ({ ...s, busy: false, saved: true }));
      reloadCatalog(); // o carrinho e os cards passam a mostrar as opções novas
    } catch (err) {
      setState((s) => ({ ...s, busy: false, error: err.message }));
    }
  };

  return (
    <form className="maker-list settings" onSubmit={save} noValidate>
      <section className="card settings-card">
        <h2 className="admin-form-title">Sobre seus pedidos</h2>
        <div className="field">
          <label htmlFor="ms-nota">Observação que aparece no carrinho</label>
          <input id="ms-nota" className="input" value={form.nota} maxLength={80} onChange={(e) => set({ nota: e.target.value })} placeholder="Ex.: Feito sob encomenda · pronto em 5 dias" />
        </div>
      </section>

      <section className="card settings-card">
        <h2 className="admin-form-title">Entrega</h2>
        <label className="check">
          <input type="checkbox" checked={form.fazEntrega} onChange={(e) => set({ fazEntrega: e.target.checked })} />
          Eu faço entregas (o cliente paga a taxa direto para mim)
        </label>
        {form.fazEntrega && (
          <div className="settings-row">
            <div className="field">
              <label htmlFor="ms-taxa">Taxa de entrega (R$)</label>
              <input id="ms-taxa" className="input" inputMode="decimal" value={form.taxaTexto} onChange={(e) => set({ taxaTexto: e.target.value })} placeholder="8,00 (vazio = grátis)" />
            </div>
            <div className="field">
              <label htmlFor="ms-area">Onde você entrega</label>
              <input id="ms-area" className="input" value={form.areaEntrega} maxLength={80} onChange={(e) => set({ areaEntrega: e.target.value })} placeholder="Ex.: Centro e bairros vizinhos" />
            </div>
          </div>
        )}
      </section>

      <section className="card settings-card">
        <h2 className="admin-form-title"><PlaceIcon kind="casa" /> Seus locais de retirada</h2>
        <p className="muted small">
          Lugares fixos onde o cliente busca e paga, combinando o horário: sua casa ou outro local que você preferir
          (ateliê, loja parceira…). Feiras e eventos ficam na seção abaixo, com data marcada.
        </p>
        {form.pontos.length === 0 && <p className="muted">Nenhum local cadastrado.</p>}
        {form.pontos.map((p, i) => (
          <fieldset className="point" key={p.id ?? `novo-${i}`}>
            <legend className="sr-only">Local {i + 1}</legend>
            <div className="field">
              <label htmlFor={`pt-tipo-${i}`}>Tipo</label>
              <select id={`pt-tipo-${i}`} className="input" value={p.tipo} onChange={(e) => setPoint(i, { tipo: e.target.value })}>
                {PICKUP_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
              </select>
            </div>
            <div className="field">
              <label htmlFor={`pt-nome-${i}`}>Nome do local</label>
              <input id={`pt-nome-${i}`} className="input" value={p.nome} maxLength={60} onChange={(e) => setPoint(i, { nome: e.target.value })} placeholder="Ex.: Feira do Produtor" />
            </div>
            <div className="field wide">
              <label htmlFor={`pt-end-${i}`}>Endereço</label>
              <input id={`pt-end-${i}`} className="input" value={p.endereco} maxLength={120} onChange={(e) => setPoint(i, { endereco: e.target.value })} placeholder="Rua, número e bairro" />
            </div>
            <div className="field wide">
              <label htmlFor={`pt-quando-${i}`}>Dias e horários</label>
              <input id={`pt-quando-${i}`} className="input" value={p.quando} maxLength={80} onChange={(e) => setPoint(i, { quando: e.target.value })} placeholder="Ex.: Sábados, 7h às 12h" />
            </div>
            <button type="button" className="link-btn danger" onClick={() => set({ pontos: form.pontos.filter((_, j) => j !== i) })}>Remover local</button>
          </fieldset>
        ))}
        {form.pontos.length < 8 && (
          <button type="button" className="add-dashed" onClick={() => set({ pontos: [...form.pontos, { ...NEW_POINT }] })}>+ Adicionar local</button>
        )}
      </section>

      <section className="card settings-card">
        <h2 className="admin-form-title"><PlaceIcon kind="feira" /> Feiras e eventos</h2>
        <p className="muted small">
          Marque as feiras em que você vai estar. Elas aparecem no carrinho como opção de retirada naquela data,
          sem precisar mudar seus locais. Feiras que já passaram somem sozinhas.
        </p>
        {fairs.length === 0 && <p className="muted">Nenhuma feira marcada.</p>}
        <ul className="fair-toggle-list">
          {fairs.slice(0, 12).map((f) => {
            const going = f.produtoras.includes(user.maker);
            return (
              <li key={f.id} className={going ? 'is-on' : ''}>
                <span>
                  <b>{f.nome}</b> <span className="muted small">· {fairLabel(f.tipo)}</span><br />
                  <span className="small">{fairWhen(f)} · {f.endereco}</span>
                </span>
                <button type="button" className={`btn ${going ? 'btn-added' : 'btn-soft'}`} aria-pressed={going} onClick={() => toggleFair(f, !going)}>
                  {going ? 'Vou ✓' : 'Vou participar'}
                </button>
              </li>
            );
          })}
        </ul>
        {fairError && <p className="form-error" role="alert">{fairError}</p>}
        <Link to="/feiras" className="more-link">Ver a agenda completa ou cadastrar uma feira →</Link>
      </section>

      {state.error && <p className="form-error" role="alert">{state.error}</p>}
      <div className="data-actions">
        <button type="submit" className="btn btn-primary btn-lg" disabled={state.busy}>{state.busy ? 'Salvando…' : 'Salvar'}</button>
        {state.saved && <span className="saved" role="status">Salvo! Já aparece na loja.</span>}
      </div>
    </form>
  );
}
