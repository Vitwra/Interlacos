import { useEffect, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import { useProducts } from '../context/ProductsContext';
import { PICKUP_TYPES } from '../data/pickup';

const NEW_POINT = { tipo: 'feira', nome: '', endereco: '', quando: '' };
const priceText = (n) => (n ? n.toFixed(2).replace('.', ',') : '');
const parsePrice = (t) => {
  const s = String(t).trim();
  return s === '' ? 0 : Number(s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s);
};

/** Aba "Entrega e retirada" da área da produtora. */
export default function MakerSettings() {
  const { token } = useAuth();
  const { reload: reloadCatalog } = useProducts();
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
        <h2 className="admin-form-title">Locais de retirada</h2>
        <p className="muted small">Onde o cliente pode buscar e pagar: sua casa, feiras, eventos, encontros…</p>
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

      {state.error && <p className="form-error" role="alert">{state.error}</p>}
      <div className="data-actions">
        <button type="submit" className="btn btn-primary btn-lg" disabled={state.busy}>{state.busy ? 'Salvando…' : 'Salvar'}</button>
        {state.saved && <span className="saved" role="status">Salvo! Já aparece na loja.</span>}
      </div>
    </form>
  );
}
