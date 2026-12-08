import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import Header from '../components/Header';
import Footer from '../components/Footer';
import Doodle from '../components/Doodle';
import { useAuth } from '../context/AuthContext';
import { useProducts } from '../context/ProductsContext';
import { api } from '../api';
import './Perfil.css';
import './Ajuda.css';

const ago = (iso) => {
  const min = Math.round((Date.now() - new Date(iso)) / 60000);
  if (min < 60) return min <= 1 ? 'agora' : `há ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `há ${h} h`;
  const d = Math.round(h / 24);
  return d === 1 ? 'ontem' : `há ${d} dias`;
};
const ROLE = { produtora: 'Produtora', equipe: 'Equipe' };

function Author({ autor, date }) {
  return (
    <p className="muted small">
      <b className="forum-author">{autor.nome}</b>
      {ROLE[autor.papel] && <span className={`chip role-${autor.papel}`}>{ROLE[autor.papel]}</span>}
      {' · '}{ago(date)}
    </p>
  );
}

function NewTopic({ categories, initial, onCreated, onCancel }) {
  const { makers } = useProducts();
  const [form, setForm] = useState({ titulo: '', corpo: '', categoria: 'duvidas', produtora: '', ...initial });
  const [state, setState] = useState({ busy: false, error: '' });
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setState({ busy: true, error: '' });
    try {
      onCreated(await api('/forum/topicos', { method: 'POST', body: { ...form, produtora: form.produtora || undefined } }));
    } catch (err) { setState({ busy: false, error: err.message }); }
  };

  return (
    <form className="card ticket-form" onSubmit={submit} noValidate>
      <div className="field">
        <label htmlFor="ft-cat">Assunto</label>
        <select id="ft-cat" className="input" value={form.categoria} onChange={set('categoria')}>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
        </select>
      </div>
      <div className="field">
        <label htmlFor="ft-maker">Sobre uma produtora? (opcional)</label>
        <select id="ft-maker" className="input" value={form.produtora} onChange={set('produtora')}>
          <option value="">Nenhuma em especial</option>
          {makers.map((m) => <option key={m.name} value={m.name}>{m.name}</option>)}
        </select>
      </div>
      <div className="field wide"><label htmlFor="ft-tit">Título</label><input id="ft-tit" className="input" value={form.titulo} onChange={set('titulo')} maxLength={150} /></div>
      <div className="field wide">
        <label htmlFor="ft-corpo">Texto</label>
        <textarea id="ft-corpo" className="input" rows={5} value={form.corpo} onChange={set('corpo')} maxLength={5000} />
      </div>
      <p className="muted small wide">O fórum é aberto: não coloque telefone, endereço nem número de pedido. Para tratar de um pedido, use a <Link to="/ajuda">Ajuda</Link>.</p>
      {state.error && <p className="form-error wide" role="alert">{state.error}</p>}
      <div className="data-actions">
        <button type="submit" className="btn btn-primary" disabled={state.busy}>{state.busy ? 'Publicando…' : 'Publicar'}</button>
        <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancelar</button>
      </div>
    </form>
  );
}

function TopicList() {
  const { user, sessionId } = useAuth();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [categories, setCategories] = useState([]);
  const [state, setState] = useState({ status: 'loading', list: [], error: '' });
  const [q, setQ] = useState('');
  const categoria = params.get('categoria') ?? '';
  const creating = params.get('novo') === '1';
  const produtora = creating ? '' : params.get('produtora') ?? ''; // ?produtora= filtra (sem criar tópico)

  useEffect(() => { api('/forum/categorias').then(setCategories).catch(() => {}); }, []);
  useEffect(() => {
    const query = new URLSearchParams({ ...(categoria ? { categoria } : {}), ...(produtora ? { produtora } : {}), ...(q.trim() ? { q: q.trim() } : {}) });
    const t = setTimeout(() => {
      api(`/forum/topicos?${query}`)
        .then((list) => setState({ status: 'ready', list, error: '' }))
        .catch((err) => setState({ status: 'error', list: [], error: err.message }));
    }, 250);
    return () => clearTimeout(t);
  }, [categoria, produtora, q, sessionId]);

  const setParam = (k, v) => { const next = new URLSearchParams(params); if (v) next.set(k, v); else next.delete(k); setParams(next, { replace: true }); };

  return (
    <>
      <section className="greeting forum-greeting">
        <div className="greeting-text">
          <p className="kicker">Comunidade</p>
          <h1>Fórum</h1>
          <p className="muted">Receitas, técnicas, experiências de compra e dúvidas. Converse com quem compra e com quem produz.</p>
        </div>
        <Doodle kind="yarn" size={110} className="greeting-cow" />
      </section>

      {creating && (user
        ? <NewTopic categories={categories}
            initial={{ categoria: params.get('categoria') || 'duvidas', produtora: params.get('produtora') ?? '' }}
            onCancel={() => setParam('novo', '')} onCreated={(t) => navigate(`/forum/${t.id}`)} />
        : <div className="card order-empty"><p>Entre para publicar no fórum.</p><Link to="/login" className="btn btn-primary">Entrar</Link></div>)}

      {produtora && (
        <p className="muted forum-filter">Conversas sobre <b>{produtora}</b> · <button type="button" className="link-btn" onClick={() => setParam('produtora', '')}>ver todas</button></p>
      )}
      <div className="forum-tools">
        <div className="maker-filters" role="tablist" aria-label="Assuntos">
          <button type="button" role="tab" aria-selected={!categoria} className={`chip-btn${!categoria ? ' is-active' : ''}`} onClick={() => setParam('categoria', '')}>Todos</button>
          {categories.map((c) => (
            <button key={c.id} type="button" role="tab" aria-selected={categoria === c.id} className={`chip-btn${categoria === c.id ? ' is-active' : ''}`} onClick={() => setParam('categoria', c.id)}>{c.label}</button>
          ))}
        </div>
        <div className="forum-actions">
          <label htmlFor="ft-busca" className="sr-only">Buscar no fórum</label>
          <input id="ft-busca" type="search" className="input" placeholder="Buscar no fórum" value={q} onChange={(e) => setQ(e.target.value)} />
          {!creating && <button type="button" className="btn btn-primary" onClick={() => setParam('novo', '1')}>Novo tópico</button>}
        </div>
      </div>

      {state.status === 'loading' ? <p className="load-state" role="status">Buscando as conversas…</p> : state.status === 'error' ? <p className="form-error" role="alert">{state.error}</p> : state.list.length === 0 ? (
        <div className="card order-empty"><p className="empty-title">Nada por aqui ainda</p><p className="muted">Que tal começar a conversa?</p></div>
      ) : (
        <ul className="ticket-list">
          {state.list.map((t) => (
            <li key={t.id}>
              <Link to={`/forum/${t.id}`} className="card ticket-row topic-row">
                <span className="ticket-main">
                  <b>{t.titulo}</b>
                  <span className="muted small topic-summary">{t.resumo}{t.resumo.length >= 180 ? '…' : ''}</span>
                  <span className="muted small">{t.autor.nome} · {t.categoriaLabel}{t.produtora ? ` · ${t.produtora}` : ''} · {ago(t.ultimaAtividade)}</span>
                </span>
                <span className="chip">{t.respostas} {t.respostas === 1 ? 'resposta' : 'respostas'}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function Topic({ id }) {
  const { user, sessionId } = useAuth();
  const navigate = useNavigate();
  const [topic, setTopic] = useState(null);
  const [error, setError] = useState('');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api(`/forum/topicos/${id}`).then(setTopic).catch((err) => setError(err.message));
  }, [id, sessionId]);
  useEffect(() => { load(); }, [load]);

  const act = async (fn) => {
    setBusy(true); setError('');
    try { await fn(); } catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  const comment = (e) => {
    e.preventDefault();
    act(async () => { await api(`/forum/topicos/${id}/comentarios`, { method: 'POST', body: { corpo: text } }); setText(''); load(); });
  };

  if (!topic) return error ? <div className="card order-empty"><p role="alert">{error}</p><Link to="/forum">Voltar ao fórum</Link></div> : <p className="load-state" role="status">Abrindo a conversa…</p>;

  return (
    <article className="topic">
      <Link to="/forum" className="link-btn">← Fórum</Link>
      <div className="card topic-card">
        <p className="kicker">{topic.categoriaLabel}{topic.produtora ? ` · ${topic.produtora}` : ''}</p>
        <h1>{topic.titulo}</h1>
        <Author autor={topic.autor} date={topic.createdAt} />
        <p className="topic-body">{topic.corpo}</p>
        {topic.podeRemover && (
          <button type="button" className="link-btn danger" disabled={busy}
            onClick={() => act(async () => { await api(`/forum/topicos/${id}`, { method: 'DELETE' }); navigate('/forum'); })}>
            {user?.admin ? 'Remover tópico (moderação)' : 'Apagar meu tópico'}
          </button>
        )}
      </div>

      <h2 className="panel-title">{topic.respostas} {topic.respostas === 1 ? 'resposta' : 'respostas'}</h2>
      <ol className="comments">
        {topic.comentarios.map((c) => (
          <li key={c.id} className={`card comment${c.removido ? ' is-removed' : ''}`}>
            {c.removido ? <p className="muted small">Comentário removido.</p> : (
              <>
                <Author autor={c.autor} date={c.createdAt} />
                <p className="topic-body">{c.corpo}</p>
                {c.podeRemover && (
                  <button type="button" className="link-btn danger" disabled={busy}
                    onClick={() => act(async () => { await api(`/forum/topicos/${id}/comentarios/${c.id}`, { method: 'DELETE' }); load(); })}>
                    Remover
                  </button>
                )}
              </>
            )}
          </li>
        ))}
      </ol>

      {user ? (
        <form className="card reply" onSubmit={comment}>
          <label htmlFor="fc-text" className="panel-label">Responder</label>
          <textarea id="fc-text" className="input" rows={3} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} />
          <div className="data-actions"><button type="submit" className="btn btn-primary" disabled={busy || text.trim().length < 2}>Publicar resposta</button></div>
        </form>
      ) : (
        <p className="muted"><Link to="/login" state={{ from: `/forum/${id}` }}>Entre</Link> para responder.</p>
      )}
      {error && <p className="form-error" role="alert">{error}</p>}
    </article>
  );
}

export default function Forum() {
  const { id } = useParams();
  return (
    <>
      <Header />
      <main className="container profile help">
        {id ? <Topic id={id} /> : <TopicList />}
      </main>
      <Footer />
    </>
  );
}
