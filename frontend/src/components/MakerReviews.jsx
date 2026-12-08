import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../api';
import { ASPECTS, Stars } from './ReviewForm';

const fmt = (n) => (n == null ? '—' : n.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }));
const date = (iso) => new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }).replace(' de ', ' ');

/** Avaliações recebidas pela produtora: médias, índice de recomendação e recados. */
export default function MakerReviews() {
  const { sessionId } = useAuth();
  const [data, setData] = useState({ status: 'loading' });

  useEffect(() => {
    api('/produtora/avaliacoes')
      .then((d) => setData({ status: 'ready', ...d }))
      .catch((err) => setData({ status: 'error', error: err.message }));
  }, [sessionId]);

  if (data.status === 'loading') return <p className="muted" role="status">Buscando avaliações…</p>;
  if (data.status === 'error') return <p className="form-error" role="alert">{data.error}</p>;
  const { resumo, avaliacoes } = data;
  if (resumo.total === 0) {
    return (
      <div className="card order-empty">
        <p className="empty-title">Nenhuma avaliação ainda</p>
        <p className="muted">Depois que você marca um pedido como entregue, o cliente pode avaliar a compra. Os recados aparecem aqui, só para você.</p>
      </div>
    );
  }

  const npsText = resumo.nps >= 50 ? 'ótimo' : resumo.nps >= 0 ? 'bom' : 'precisa de atenção';
  return (
    <div className="maker-list">
      <section className="card reviews-summary" aria-label="Resumo das avaliações">
        <div className="reviews-big">
          <span className="reviews-avg">{fmt(resumo.media)}</span>
          <Stars value={resumo.media} />
          <span className="muted small">{resumo.total} {resumo.total === 1 ? 'avaliação' : 'avaliações'} · média pública</span>
        </div>
        <ul className="aspect-bars">
          {ASPECTS.map((a) => (
            <li key={a.id}>
              <span>{a.label}</span>
              <span className="bar" aria-hidden="true"><span style={{ width: `${(resumo.aspectos[a.id] / 5) * 100}%` }} /></span>
              <b>{fmt(resumo.aspectos[a.id])}</b>
            </li>
          ))}
        </ul>
        <div className="nps-box">
          <span className="reviews-avg">{resumo.nps > 0 ? `+${resumo.nps}` : resumo.nps}</span>
          <span className="small"><b>Índice de recomendação</b> ({npsText})</span>
          <span className="muted small">% de quem deu 9 ou 10 menos % de quem deu de 0 a 6. Vai de −100 a +100. Só você vê.</span>
        </div>
      </section>

      <h2 className="panel-title">Recados dos clientes</h2>
      <p className="muted small">🔒 Só você vê estes recados. Na loja aparece apenas a sua nota média.</p>
      {avaliacoes.map((r) => (
        <article key={`${r.pedido}`} className="card review-card">
          <div className="order-head">
            <span><Stars value={r.nota} /> <b>{r.cliente}</b> <span className="muted small">· pedido {r.pedido} · {date(r.em)}</span></span>
            <span className="chip">Recomendaria: {r.recomenda}/10</span>
          </div>
          <p className="muted small">{ASPECTS.map((a) => `${a.label}: ${r.aspectos[a.id]}★`).join(' · ')}</p>
          {r.conselho ? <blockquote className="review-quote">“{r.conselho}”</blockquote> : <p className="muted small">Sem recado.</p>}
          {r.foto && (
            <a href={r.foto} target="_blank" rel="noreferrer" className="review-photo-link">
              <img src={r.foto} alt={`Foto enviada por ${r.cliente}`} className="review-photo-thumb" />
              <span className="small">Foto enviada por {r.cliente}</span>
            </a>
          )}
        </article>
      ))}
    </div>
  );
}
