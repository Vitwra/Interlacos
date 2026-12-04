import { useState } from 'react';
import { Link } from 'react-router-dom';
import Header from '../components/Header';
import Footer from '../components/Footer';
import Doodle from '../components/Doodle';
import PlaceIcon from '../components/PlaceIcon';
import LoadState from '../components/LoadState';
import { useAuth } from '../context/AuthContext';
import { useProducts } from '../context/ProductsContext';
import { FAIR_TYPES, fairLabel } from '../data/pickup';
import { api } from '../api';
import './Perfil.css';
import './Feiras.css';

const EMPTY = { nome: '', tipo: 'feira', endereco: '', data: '', inicio: '08:00', fim: '12:00', descricao: '' };
const hour = (hhmm) => { const [h, m] = hhmm.split(':'); return m === '00' ? `${Number(h)}h` : `${Number(h)}h${m}`; };

function FairForm({ initial, onSave, onCancel }) {
  const [form, setForm] = useState({ ...EMPTY, ...initial });
  const [state, setState] = useState({ busy: false, error: '' });
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setState({ busy: true, error: '' });
    try { await onSave(form); } catch (err) { setState({ busy: false, error: err.message }); }
  };

  return (
    <form className="card fair-form" onSubmit={submit} noValidate>
      <div className="field wide"><label htmlFor="ff-nome">Nome</label><input id="ff-nome" className="input" value={form.nome} onChange={set('nome')} maxLength={60} placeholder="Ex.: Feira do Produtor" /></div>
      <div className="field">
        <label htmlFor="ff-tipo">Tipo</label>
        <select id="ff-tipo" className="input" value={form.tipo} onChange={set('tipo')}>
          {FAIR_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
        </select>
      </div>
      <div className="field"><label htmlFor="ff-data">Data</label><input id="ff-data" type="date" className="input" value={form.data} onChange={set('data')} /></div>
      <div className="field"><label htmlFor="ff-ini">Começa</label><input id="ff-ini" type="time" className="input" value={form.inicio} onChange={set('inicio')} /></div>
      <div className="field"><label htmlFor="ff-fim">Termina</label><input id="ff-fim" type="time" className="input" value={form.fim} onChange={set('fim')} /></div>
      <div className="field wide"><label htmlFor="ff-end">Endereço</label><input id="ff-end" className="input" value={form.endereco} onChange={set('endereco')} maxLength={120} placeholder="Praça, rua, bairro" /></div>
      <div className="field wide"><label htmlFor="ff-desc">Descrição (opcional)</label><input id="ff-desc" className="input" value={form.descricao} onChange={set('descricao')} maxLength={200} placeholder="O que vai ter por lá" /></div>
      {state.error && <p className="form-error wide" role="alert">{state.error}</p>}
      <div className="data-actions">
        <button type="submit" className="btn btn-primary" disabled={state.busy}>{state.busy ? 'Salvando…' : initial ? 'Salvar' : 'Cadastrar feira'}</button>
        <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancelar</button>
      </div>
    </form>
  );
}

function FairCard({ fair, onEdit, onChanged }) {
  const { user, token } = useAuth();
  const [error, setError] = useState('');
  const d = new Date(`${fair.data}T12:00:00`);
  const isMaker = user?.role === 'produtora';
  const going = isMaker && fair.produtoras.includes(user.maker);

  const act = async (fn) => {
    setError('');
    try { await fn(); } catch (err) { setError(err.message); }
  };

  return (
    <article className={`card fair type-${fair.tipo}`}>
      <div className="fair-date" aria-hidden="true">
        <span className="fair-weekday">{d.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '')}</span>
        <span className="fair-day">{d.getDate()}</span>
        <span className="fair-month">{d.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '')}</span>
      </div>
      <div className="fair-body">
        <div className="fair-head">
          <h3>{fair.nome}</h3>
          <span className="chip fair-type"><PlaceIcon kind="feira" /> {fairLabel(fair.tipo)}</span>
        </div>
        <p className="fair-when">
          <span className="sr-only">{d.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}, </span>
          {hour(fair.inicio)} às {hour(fair.fim)} · {fair.endereco}
        </p>
        {fair.descricao && <p className="muted small">{fair.descricao}</p>}
        <div className="fair-makers">
          {fair.produtoras.length === 0
            ? <span className="muted small">Nenhuma produtora confirmada ainda.</span>
            : fair.produtoras.map((m) => <Link key={m} to={`/produtos?produtora=${encodeURIComponent(m)}`} className="chip maker-chip">{m}</Link>)}
        </div>
        {fair.produtoras.length > 0 && (
          <p className="muted small">Ao comprar dessas produtoras, escolha “{fair.nome}” no carrinho para retirar aqui.</p>
        )}
        {(isMaker || fair.podeEditar) && (
          <div className="fair-actions">
            {isMaker && (
              <button
                type="button"
                className={`btn ${going ? 'btn-added' : 'btn-soft'}`}
                aria-pressed={going}
                onClick={() => act(async () => onChanged(await api(`/feiras/${fair.id}/participar`, { method: 'POST', token, body: { vou: !going } })))}
              >
                {going ? 'Vou participar ✓' : 'Vou participar'}
              </button>
            )}
            {fair.podeEditar && <button type="button" className="link-btn" onClick={onEdit}>Editar</button>}
            {fair.podeEditar && (
              <button type="button" className="link-btn danger" onClick={() => act(async () => { await api(`/feiras/${fair.id}`, { method: 'DELETE', token }); onChanged(null, fair.id); })}>
                Apagar
              </button>
            )}
          </div>
        )}
        {error && <p className="form-error" role="alert">{error}</p>}
      </div>
    </article>
  );
}

export default function Feiras() {
  const { user, token } = useAuth();
  const { fairs, status, reload } = useProducts();
  const [editing, setEditing] = useState(null); // null · 'nova' · id
  const canCreate = user && (user.role === 'produtora' || user.admin);

  // Datas agrupadas por mês
  const byMonth = fairs.reduce((acc, f) => {
    const label = new Date(`${f.data}T12:00:00`).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
    const key = label[0].toUpperCase() + label.slice(1); // "Dezembro de 2026"
    (acc[key] ??= []).push(f);
    return acc;
  }, {});

  const saved = () => { setEditing(null); reload(); };
  const save = async (id, form) => {
    await api(id ? `/feiras/${id}` : '/feiras', { method: id ? 'PUT' : 'POST', token, body: form });
    saved();
  };

  return (
    <>
      <Header />
      <main className="container profile">
        <section className="greeting fairs-greeting">
          <div className="greeting-text">
            <p className="kicker">Agenda</p>
            <h1>Feiras e eventos</h1>
            <p className="muted">Onde encontrar as produtoras, comprar ao vivo e retirar suas encomendas.</p>
          </div>
          <Doodle kind="carrot" size={110} className="greeting-cow" />
        </section>

        {canCreate && (editing === 'nova'
          ? <FairForm onSave={(f) => save(null, f)} onCancel={() => setEditing(null)} />
          : <button type="button" className="add-dashed fairs-add" onClick={() => setEditing('nova')}>+ Cadastrar feira ou evento</button>)}

        {status !== 'ready' ? <LoadState /> : fairs.length === 0 ? (
          <div className="card order-empty"><p className="empty-title">Nenhuma feira marcada</p><p className="muted">Volte em breve!</p></div>
        ) : Object.entries(byMonth).map(([month, list]) => (
          <section key={month} className="fair-month-group">
            <h2 className="fair-month-title">{month}</h2>
            <div className="maker-list">
              {list.map((f) => (editing === f.id
                ? <FairForm key={f.id} initial={f} onSave={(form) => save(f.id, form)} onCancel={() => setEditing(null)} />
                : <FairCard key={f.id} fair={f} onEdit={() => setEditing(f.id)} onChanged={() => reload()} />))}
            </div>
          </section>
        ))}
      </main>
      <Footer />
    </>
  );
}
