// Aba "Dados da conta": nome e celular, acesso de produtora e excluir a conta.
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../api';

export default function Dados() {
  const { user, updateProfile } = useAuth();
  const [form, setForm] = useState({ nome: user.name, telefone: user.phone ?? '' });
  const [state, setState] = useState({ busy: false, saved: false, error: '' });

  const update = (field) => (e) => {
    setForm({ ...form, [field]: e.target.value });
    setState((s) => ({ ...s, saved: false }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.nome.trim()) {
      setState({ busy: false, saved: false, error: 'Informe seu nome.' });
      return;
    }
    setState({ busy: true, saved: false, error: '' });
    try {
      await updateProfile({ nome: form.nome.trim(), telefone: form.telefone.trim() || null });
      setState({ busy: false, saved: true, error: '' });
    } catch (err) {
      setState({ busy: false, saved: false, error: err.message });
    }
  };

  return (
    <>
      <h2 className="panel-title">Dados da conta</h2>
      <form className="card data-form" onSubmit={handleSubmit} noValidate>
        <div className="field"><label htmlFor="pn">Nome</label><input id="pn" className="input" value={form.nome} onChange={update('nome')} autoComplete="name" /></div>
        <div className="field">
          <label htmlFor="pe">E-mail</label>
          <input id="pe" type="email" className="input" value={user.email} readOnly aria-describedby="pe-hint" />
          <small id="pe-hint" className="muted small">O e-mail é usado para entrar e não pode ser trocado por aqui.</small>
        </div>
        <div className="field"><label htmlFor="pt">Celular</label><input id="pt" type="tel" className="input" value={form.telefone} onChange={update('telefone')} placeholder="(00) 9 0000-0000" autoComplete="tel" /></div>
        <div className="data-actions">
          <button type="submit" className="btn btn-primary" disabled={state.busy}>{state.busy ? 'Salvando…' : 'Salvar alterações'}</button>
          {state.saved && <span className="saved" role="status">Alterações salvas!</span>}
          {state.error && <span className="form-error" role="alert">{state.error}</span>}
        </div>
      </form>
      <p className="muted small">Como usamos seus dados: <Link to="/termos">termos de uso e política de privacidade</Link>.</p>
      {user.role !== 'produtora' && <MakerInvite />}
      <DeleteAccount />
    </>
  );
}

/**
 * "Sou produtora": a equipe liberou este e-mail e entregou um código pessoalmente.
 * Sem o código, quem criasse a conta com o e-mail de outra pessoa viraria produtora no lugar dela.
 */
function MakerInvite() {
  const { setUser } = useAuth();
  const [open, setOpen] = useState(false);
  const [codigo, setCodigo] = useState('');
  const [state, setState] = useState({ busy: false, error: '' });

  const submit = async (e) => {
    e.preventDefault();
    setState({ busy: true, error: '' });
    try {
      setUser(await api('/conta/produtora', { method: 'POST', body: { codigo } }));
    } catch (err) { setState({ busy: false, error: err.message }); }
  };

  if (!open) return <button type="button" className="link-btn maker-invite-link" onClick={() => setOpen(true)}>Sou produtora e recebi um código</button>;
  return (
    <form className="card data-form" onSubmit={submit}>
      <div className="wide">
        <h3>Ativar acesso de produtora</h3>
        <p className="small">Digite o código que a equipe Interlaços te entregou. Ele só funciona na conta com o e-mail que você passou para a equipe.</p>
      </div>
      <div className="field">
        <label htmlFor="inv-code">Código</label>
        <input id="inv-code" className="input" value={codigo} onChange={(e) => setCodigo(e.target.value.toUpperCase())} placeholder="ABCD-EFGH" maxLength={12} autoComplete="one-time-code" />
      </div>
      <div className="data-actions">
        <button type="submit" className="btn btn-primary" disabled={state.busy || codigo.trim().length < 8}>{state.busy ? 'Ativando…' : 'Ativar'}</button>
        <button type="button" className="btn btn-ghost" onClick={() => { setOpen(false); setCodigo(''); }}>Voltar</button>
        {state.error && <span className="form-error" role="alert">{state.error}</span>}
      </div>
    </form>
  );
}

/** Excluir a conta (LGPD): pede a senha de novo. */
function DeleteAccount() {
  const { deleteAccount } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [senha, setSenha] = useState('');
  const [state, setState] = useState({ busy: false, error: '' });

  const submit = async (e) => {
    e.preventDefault();
    setState({ busy: true, error: '' });
    try {
      await deleteAccount(senha);
      navigate('/', { replace: true });
    } catch (err) { setState({ busy: false, error: err.message }); }
  };

  if (!open) return <button type="button" className="link-btn danger delete-account" onClick={() => setOpen(true)}>Excluir minha conta</button>;
  return (
    <form className="card data-form danger-zone" onSubmit={submit}>
      <div className="wide">
        <h3>Excluir minha conta</h3>
        <p className="small">
          Apagamos seu nome, e-mail, telefone e endereços. Os pedidos continuam no histórico das produtoras, sem seus dados.
          Não dá para desfazer. Pedidos em andamento precisam ser entregues ou cancelados antes.
        </p>
      </div>
      <div className="field"><label htmlFor="del-pw">Confirme sua senha</label><input id="del-pw" type="password" className="input" value={senha} onChange={(e) => setSenha(e.target.value)} autoComplete="current-password" /></div>
      <div className="data-actions">
        <button type="submit" className="btn btn-danger" disabled={state.busy || !senha}>{state.busy ? 'Excluindo…' : 'Excluir para sempre'}</button>
        <button type="button" className="btn btn-ghost" onClick={() => { setOpen(false); setSenha(''); }}>Voltar</button>
        {state.error && <span className="form-error" role="alert">{state.error}</span>}
      </div>
    </form>
  );
}
