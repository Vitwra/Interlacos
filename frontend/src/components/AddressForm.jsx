import { useState } from 'react';

const EMPTY = { apelido: '', rua: '', complemento: '', bairro: '', cidade: '', uf: 'MG', cep: '', principal: false };

/** Formulário de endereço. onSave recebe os campos e pode lançar erro (mostrado aqui). */
export default function AddressForm({ initial, onSave, onCancel, submitLabel = 'Salvar endereço' }) {
  const [form, setForm] = useState({ ...EMPTY, ...initial });
  const [state, setState] = useState({ busy: false, error: '' });
  const set = (field) => (e) => setForm({ ...form, [field]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setState({ busy: true, error: '' });
    try {
      await onSave(form);
    } catch (err) {
      setState({ busy: false, error: err.message });
    }
  };

  const field = (id, label, { wide = false, ...props } = {}) => (
    <div className={`field${wide ? ' wide' : ''}`}>
      <label htmlFor={`ad-${id}`}>{label}</label>
      <input id={`ad-${id}`} className="input" value={form[id]} onChange={set(id)} {...props} />
    </div>
  );

  return (
    <form className="card address-form" onSubmit={handleSubmit} noValidate>
      {field('cep', 'CEP', { inputMode: 'numeric', autoComplete: 'postal-code', placeholder: '00000-000' })}
      {field('apelido', 'Apelido', { placeholder: 'Casa, trabalho…' })}
      {field('rua', 'Rua e número', { autoComplete: 'address-line1', wide: true })}
      {field('complemento', 'Complemento (opcional)', { autoComplete: 'address-line2', placeholder: 'Apto, bloco, referência' })}
      {field('bairro', 'Bairro')}
      {field('cidade', 'Cidade', { autoComplete: 'address-level2' })}
      {field('uf', 'UF', { maxLength: 2, autoComplete: 'address-level1' })}
      <label className="check wide">
        <input type="checkbox" checked={form.principal} onChange={set('principal')} /> Usar como endereço principal
      </label>
      {state.error && <p className="form-error wide" role="alert">{state.error}</p>}
      <div className="data-actions">
        <button type="submit" className="btn btn-primary" disabled={state.busy}>{state.busy ? 'Salvando…' : submitLabel}</button>
        {onCancel && <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancelar</button>}
      </div>
    </form>
  );
}

/** Endereço em duas linhas. */
export function AddressText({ address: a }) {
  return (
    <>
      {a.rua}{a.complemento ? ` · ${a.complemento}` : ''} · {a.bairro}<br />
      {a.cidade}, {a.uf} · {a.cep}
    </>
  );
}
