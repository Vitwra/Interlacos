import { useState } from 'react';
import { api } from '../api';

/**
 * "Esqueci minha senha", sem login.
 * Passo 1: a pessoa pede ajuda (e-mail e um contato). A equipe confirma a identidade pelo telefone da conta.
 * Passo 2: com o código que a equipe passou, ela escolhe a senha nova.
 */
export default function ForgotPassword({ initialEmail = '', onDone, onBack }) {
  const [step, setStep] = useState('pedir'); // 'pedir' | 'enviado' | 'codigo'
  const [form, setForm] = useState({ email: initialEmail, contato: '', codigo: '', senha: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  const run = async (fn) => {
    setError('');
    setBusy(true);
    try {
      await fn();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const request = (e) => {
    e.preventDefault();
    if (!form.email.includes('@')) return setError('Digite o e-mail da sua conta.');
    return run(async () => {
      await api('/auth/recuperar', { method: 'POST', body: { email: form.email.trim(), contato: form.contato.trim() } });
      setStep('enviado');
    });
  };

  const reset = (e) => {
    e.preventDefault();
    if (!form.email.includes('@') || !form.codigo.trim()) return setError('Preencha o e-mail e o código.');
    if (form.senha.length < 8) return setError('A senha nova precisa ter pelo menos 8 caracteres.');
    return run(async () => {
      await api('/auth/redefinir', { method: 'POST', body: { email: form.email.trim(), codigo: form.codigo, senha: form.senha } });
      onDone(form.email.trim());
    });
  };

  const emailField = (
    <div className="field">
      <label htmlFor="fp-email">E-mail da conta</label>
      <input id="fp-email" type="email" className="input" value={form.email} onChange={set('email')} autoComplete="email" placeholder="voce@email.com" />
    </div>
  );
  const footer = (
    <>
      {error && <p className="form-error" role="alert">{error}</p>}
      <p className="switch"><button type="button" onClick={onBack}>Voltar para o login</button></p>
    </>
  );

  if (step === 'codigo') {
    return (
      <form onSubmit={reset} noValidate>
        <h1>Senha nova</h1>
        <p className="login-sub">Use o código que a equipe Interlaços te passou. Ele vale 24 horas.</p>
        {emailField}
        <div className="field">
          <label htmlFor="fp-codigo">Código</label>
          <input id="fp-codigo" className="input" inputMode="numeric" value={form.codigo} onChange={set('codigo')} autoComplete="one-time-code" placeholder="0000 0000" maxLength={9} />
        </div>
        <div className="field">
          <label htmlFor="fp-senha">Senha nova</label>
          <input id="fp-senha" type="password" className="input" value={form.senha} onChange={set('senha')} autoComplete="new-password" placeholder="Pelo menos 8 caracteres" />
        </div>
        <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={busy}>{busy ? 'Trocando…' : 'Trocar a senha'}</button>
        {footer}
      </form>
    );
  }

  return (
    <form onSubmit={request} noValidate>
      <h1>Esqueci minha senha</h1>
      {step === 'enviado' ? (
        <p className="saved" role="status">
          Pedido recebido. Se houver uma conta com esse e-mail, a equipe vai ligar para o telefone cadastrado,
          confirmar que é você e passar um código.
        </p>
      ) : (
        <>
          <p className="login-sub">Ainda não mandamos e-mail: a equipe confere que é você por telefone e passa um código.</p>
          {emailField}
          <div className="field">
            <label htmlFor="fp-contato">Telefone para contato <span className="muted small">(opcional)</span></label>
            <input id="fp-contato" className="input" value={form.contato} onChange={set('contato')} maxLength={80} autoComplete="tel" placeholder="(31) 9 0000-0000" />
          </div>
          <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={busy}>{busy ? 'Enviando…' : 'Pedir ajuda'}</button>
        </>
      )}
      <p className="switch">
        Já recebeu o código?{' '}
        <button type="button" onClick={() => { setStep('codigo'); setError(''); }}>Já tenho um código</button>
      </p>
      {footer}
    </form>
  );
}
