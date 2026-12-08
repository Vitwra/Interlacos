// Vendas fora do site (feira, encomenda): registrar, desfazer e ver a próxima feira.
import { useState } from 'react';
import { api } from '../../api';
import { formatBRL } from '../../data/products';
import { fairWhen } from '../../data/pickup';

const todayISO = () => new Date().toLocaleDateString('sv-SE');
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

/** "Vendi fora do site": baixa a reserva do site para ninguém comprar on-line o que já foi vendido. */
export function SaleForm({ product, fairs, onDone, onCancel }) {
  const todays = fairs.filter((f) => f.data === todayISO());
  const [qtd, setQtd] = useState('1');
  const [feiraId, setFeiraId] = useState(todays[0]?.id ?? '');
  const [state, setState] = useState({ busy: false, error: '' });

  const submit = async (e) => {
    e.preventDefault();
    const n = Number(qtd);
    if (!Number.isInteger(n) || n < 1) return setState({ busy: false, error: 'Informe quantas unidades vendeu.' });
    if (n > product.stock) return setState({ busy: false, error: `Sobraram só ${product.stock} na reserva do site.` });
    setState({ busy: true, error: '' });
    try {
      const res = await api(`/produtora/produtos/${product.id}/venda-fora`, { method: 'POST', body: { qtd: n, ...(feiraId ? { feiraId } : {}) } });
      onDone(res);
    } catch (err) {
      setState({ busy: false, error: err.message });
    }
  };

  return (
    <form className="sale-form" onSubmit={submit} noValidate>
      <div className="field">
        <label htmlFor={`sale-qtd-${product.id}`}>Quantas vendeu?</label>
        <input id={`sale-qtd-${product.id}`} className="input" type="number" min="1" max={product.stock} step="1" value={qtd} onChange={(e) => setQtd(e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor={`sale-where-${product.id}`}>Onde?</label>
        <select id={`sale-where-${product.id}`} className="input" value={feiraId} onChange={(e) => setFeiraId(e.target.value)}>
          {todays.map((f) => <option key={f.id} value={f.id}>{f.nome} (hoje)</option>)}
          <option value="">Outro lugar (encomenda, porta de casa…)</option>
        </select>
      </div>
      <p className="muted small wide">
        Sai da reserva do site: tem {plural(product.stock, 'unidade', 'unidades')} livres.
        {product.guardadoPedidos > 0 && ` ${plural(product.guardadoPedidos, 'unidade está guardada', 'unidades estão guardadas')} para pedidos do site e não entra aqui.`}
      </p>
      {state.error && <p className="form-error wide" role="alert">{state.error}</p>}
      <div className="data-actions wide">
        <button type="submit" className="btn btn-primary btn-sm" disabled={state.busy}>{state.busy ? 'Registrando…' : 'Registrar venda'}</button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onCancel}>Cancelar</button>
      </div>
    </form>
  );
}

/** Lista das vendas registradas fora do site, com "Desfazer" para registro errado. */
export function SalesHistory({ sales, onUndo }) {
  const [open, setOpen] = useState(false);
  if (sales.length === 0) return null;
  const when = (iso) => new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  return (
    <section className="card sales-history">
      <button type="button" className="link-btn" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {open ? '▾' : '▸'} Vendas fora do site ({sales.length})
      </button>
      {open && (
        <ul>
          {sales.map((s) => (
            <li key={s.id}>
              <span>{when(s.em)} · {s.qtd}× {s.produto} · {s.feira ? s.feira.nome : 'outro lugar'} · {formatBRL(s.qtd * s.preco)}</span>
              <button type="button" className="link-btn danger" onClick={() => onUndo(s)}>Desfazer</button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Próxima feira da produtora: o que sobrou da reserva do site pode ir junto. */
export function NextFair({ fair, products }) {
  const leftovers = products.filter((p) => p.active !== false && p.stock > 0);
  return (
    <section className="card next-fair">
      <h3>Próxima feira: {fair.nome}</h3>
      <p className="muted small">{fairWhen(fair)} · {fair.endereco}</p>
      {leftovers.length ? (
        <>
          <p>Ainda na reserva do site (pode levar): {leftovers.map((p) => `${p.name} (${p.stock})`).join(', ')}.</p>
          <p className="muted small">
            Vendeu na feira? Registre em “Vendi fora do site” logo depois, assim a loja não vende a mesma peça.
            As unidades de pedidos já feitos ficam guardadas para os clientes.
          </p>
        </>
      ) : (
        <p className="muted small">Tudo o que você reservou para o site já foi vendido ou está guardado para pedidos.</p>
      )}
    </section>
  );
}
