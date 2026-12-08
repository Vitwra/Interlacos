// Aba "Endereços".
import { useState } from 'react';
import AddressForm, { AddressText } from '../AddressForm';
import { useAuth } from '../../context/AuthContext';

export default function Enderecos() {
  const { user, addressRequest } = useAuth();
  const addresses = user.addresses;
  // null: só a lista · 'novo': formulário vazio · id: editando aquele endereço
  const [editing, setEditing] = useState(addresses.length === 0 ? 'novo' : null);
  const [error, setError] = useState('');

  const run = async (path, method) => {
    setError('');
    try { await addressRequest(path, method); } catch (err) { setError(err.message); }
  };

  return (
    <>
      <h2 className="panel-title">Endereços</h2>
      {addresses.length === 0 && <p className="muted">Cadastre um endereço para receber seus pedidos em casa.</p>}
      {error && <p className="form-error" role="alert">{error}</p>}

      {addresses.map((a) => (editing === a.id ? (
        <AddressForm
          key={a.id}
          initial={a}
          onCancel={() => setEditing(null)}
          onSave={async (form) => { await addressRequest(`/${a.id}`, 'PUT', form); setEditing(null); }}
        />
      ) : (
        <div className="card address-card" key={a.id}>
          <div className="address-head">
            <h3>{a.apelido}</h3>
            {a.principal && <span className="chip" style={{ background: 'var(--butter)' }}>Principal</span>}
          </div>
          <p className="address"><AddressText address={a} /></p>
          <div className="address-actions">
            <button type="button" className="link-btn" onClick={() => setEditing(a.id)}>Editar</button>
            {!a.principal && <button type="button" className="link-btn" onClick={() => run(`/${a.id}/principal`, 'POST')}>Tornar principal</button>}
            <button type="button" className="link-btn danger" onClick={() => run(`/${a.id}`, 'DELETE')}>Remover</button>
          </div>
        </div>
      )))}

      {editing === 'novo' ? (
        <AddressForm
          initial={{ principal: addresses.length === 0 }}
          submitLabel="Adicionar endereço"
          onCancel={addresses.length ? () => setEditing(null) : undefined}
          onSave={async (form) => { await addressRequest('', 'POST', form); setEditing(null); }}
        />
      ) : (
        <button type="button" className="add-dashed" onClick={() => setEditing('novo')}>+ Adicionar endereço</button>
      )}
    </>
  );
}
