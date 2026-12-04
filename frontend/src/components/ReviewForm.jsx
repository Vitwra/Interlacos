import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../api';

export const ASPECTS = [
  { id: 'produto', label: 'Qualidade do produto' },
  { id: 'descricao', label: 'Igual à descrição e à foto' },
  { id: 'atendimento', label: 'Atendimento e combinação' },
  { id: 'recebimento', label: 'Entrega ou retirada' },
];
const STAR_WORDS = ['', 'Muito ruim', 'Ruim', 'Ok', 'Bom', 'Excelente'];

/** Estrelas de 1 a 5 como botões de rádio (funciona com teclado e leitor de tela). */
export function StarInput({ name, label, value, onChange, big = false }) {
  return (
    <fieldset className={`stars-input${big ? ' is-big' : ''}`}>
      <legend>{label}</legend>
      <div className="stars-row">
        {[1, 2, 3, 4, 5].map((n) => (
          <label key={n} className={`star${n <= value ? ' is-on' : ''}`} title={STAR_WORDS[n]}>
            <input type="radio" name={name} value={n} checked={value === n} onChange={() => onChange(n)} className="sr-only" />
            <span aria-hidden="true">★</span>
            <span className="sr-only">{n} {n === 1 ? 'estrela' : 'estrelas'} — {STAR_WORDS[n]}</span>
          </label>
        ))}
        <span className="muted small star-word">{STAR_WORDS[value] ?? ''}</span>
      </div>
    </fieldset>
  );
}

export function Stars({ value }) {
  const full = Math.round(value ?? 0);
  return <span className="stars" aria-label={`${value} de 5 estrelas`}>{'★'.repeat(full)}<span className="stars-off">{'★'.repeat(5 - full)}</span></span>;
}

/**
 * Pesquisa de satisfação de uma produtora num pedido.
 * O recado (conselho) é enviado só para a produtora; a nota média é pública.
 */
export default function ReviewForm({ order, maker, current, onSaved, onCancel }) {
  const { token } = useAuth();
  const [form, setForm] = useState(current ?? { nota: 0, aspectos: { produto: 0, descricao: 0, atendimento: 0, recebimento: 0 }, recomenda: null, conselho: '' });
  const [state, setState] = useState({ busy: false, error: '', done: false });
  const firstName = maker.split(' ')[0];

  const submit = async (e) => {
    e.preventDefault();
    setState({ busy: true, error: '', done: false });
    try {
      const updated = await api(`/pedidos/${encodeURIComponent(order.code)}/avaliacao`, {
        method: 'PUT', token, body: { produtora: maker, ...form, conselho: form.conselho.trim() },
      });
      setState({ busy: false, error: '', done: true });
      onSaved(updated);
    } catch (err) {
      setState({ busy: false, error: err.message, done: false });
    }
  };

  if (state.done) {
    return (
      <div className="review-done" role="status">
        <p><b>Obrigado! Sua avaliação foi enviada para {maker}.</b></p>
        <p className="muted small">Quer conversar sobre essa compra com outras pessoas?{' '}
          <Link to={`/forum?novo=1&categoria=experiencias&produtora=${encodeURIComponent(maker)}`}>Abrir um tópico no fórum</Link>.
          {' '}Teve um problema? <Link to={`/ajuda?pedido=${encodeURIComponent(order.code)}&produtora=${encodeURIComponent(maker)}`}>Fale com a gente</Link>.
        </p>
      </div>
    );
  }

  return (
    <form className="review-form" onSubmit={submit} noValidate>
      <p className="review-title">Como foi comprar de <b>{maker}</b>?</p>
      <StarInput big name={`nota-${maker}`} label="Nota geral" value={form.nota} onChange={(nota) => setForm({ ...form, nota })} />
      <div className="review-aspects">
        {ASPECTS.map((a) => (
          <StarInput key={a.id} name={`${a.id}-${maker}`} label={a.label} value={form.aspectos[a.id]}
            onChange={(v) => setForm({ ...form, aspectos: { ...form.aspectos, [a.id]: v } })} />
        ))}
      </div>

      <fieldset className="nps">
        <legend>De 0 a 10, quanto você recomendaria {maker} a um amigo?</legend>
        <div className="nps-row">
          {Array.from({ length: 11 }, (_, n) => (
            <label key={n} className={`nps-btn${form.recomenda === n ? ' is-on' : ''}`}>
              <input type="radio" name={`nps-${maker}`} value={n} checked={form.recomenda === n} onChange={() => setForm({ ...form, recomenda: n })} className="sr-only" />
              {n}
            </label>
          ))}
        </div>
        <div className="nps-legend muted small"><span>Não recomendaria</span><span>Com certeza</span></div>
      </fieldset>

      <div className="field">
        <label htmlFor={`cons-${maker}`}>Conselho ou recado para {firstName} (opcional)</label>
        <textarea id={`cons-${maker}`} className="input" rows={3} maxLength={600} value={form.conselho}
          onChange={(e) => setForm({ ...form, conselho: e.target.value })}
          placeholder="O que ela pode melhorar ou continuar fazendo?" aria-describedby={`cons-hint-${maker}`} />
        <p id={`cons-hint-${maker}`} className="review-privacy">
          🔒 Este recado é <b>enviado só para {maker}</b>, com seu primeiro nome. Não aparece na loja.
          A nota média dela, sim, fica visível para outras pessoas.
        </p>
      </div>

      {state.error && <p className="form-error" role="alert">{state.error}</p>}
      <div className="data-actions">
        <button type="submit" className="btn btn-primary" disabled={state.busy}>{state.busy ? 'Enviando…' : current ? 'Salvar avaliação' : 'Enviar avaliação'}</button>
        <button type="button" className="btn btn-ghost" onClick={onCancel}>Agora não</button>
      </div>
      <p className="muted small">Prefere debater com a comunidade? <Link to={`/forum?novo=1&categoria=experiencias&produtora=${encodeURIComponent(maker)}`}>Abrir no fórum</Link>.</p>
    </form>
  );
}
