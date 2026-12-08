import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';

const when = (iso) => new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

/**
 * Pedidos de "esqueci minha senha". A equipe liga para o telefone da conta para confirmar que é
 * a pessoa, gera o código e passa por telefone. O código vale 24 horas e só uma vez.
 */
export default function PasswordResets() {
  const [list, setList] = useState(null);
  const [error, setError] = useState('');
  const [issued, setIssued] = useState(null); // { email, codigo }

  const load = useCallback(() => {
    api('/admin/recuperacoes').then(setList).catch((err) => setError(err.message));
  }, []);
  useEffect(load, [load]);

  const issue = async (id) => {
    setError('');
    try {
      setIssued(await api(`/admin/recuperacoes/${id}/codigo`, { method: 'POST' }));
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  if (!list) return error ? <p className="form-error" role="alert">{error}</p> : <p className="muted">Carregando…</p>;

  return (
    <div className="maker-list">
      <p className="muted small">
        Antes de gerar o código, confirme que é a dona da conta: ligue para o telefone cadastrado na conta
        (não só para o contato que a pessoa deixou) e confira nome e algum pedido recente.
      </p>
      {error && <p className="form-error" role="alert">{error}</p>}
      {issued && (
        <div className="card invite-card" role="status">
          <p className="kicker">Código para {issued.email}</p>
          <p className="invite-code">{issued.codigo}</p>
          <p className="small">Passe por telefone. A pessoa abre <b>Entrar › Esqueci minha senha › Já tenho um código</b>. Vale 24 horas e só uma vez.</p>
          <button type="button" className="btn btn-ghost" onClick={() => setIssued(null)}>Já passei</button>
        </div>
      )}
      {list.length === 0 ? (
        <p className="muted">Nenhum pedido de recuperação em aberto.</p>
      ) : (
        <div className="card admin-table-wrap">
          <table className="admin-table">
            <thead><tr><th>Pessoa</th><th>Telefone da conta</th><th>Contato deixado</th><th>Pedido</th><th><span className="sr-only">Ações</span></th></tr></thead>
            <tbody>
              {list.map((r) => (
                <tr key={r.id}>
                  <td><b>{r.nome}</b><br /><span className="muted small">{r.email}</span></td>
                  <td>{r.telefoneConta || <span className="muted">não cadastrado</span>}</td>
                  <td>{r.contato || '—'}</td>
                  <td>{when(r.em)}<br /><span className="muted small">{r.status === 'codigo_gerado' ? 'código já gerado' : 'esperando'}</span></td>
                  <td>
                    <button type="button" className="link-btn" onClick={() => issue(r.id)}>
                      {r.status === 'codigo_gerado' ? 'Gerar outro código' : 'Gerar código'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
