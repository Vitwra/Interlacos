import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Doodle, { DoodleGroup } from '../components/Doodle';
import ForgotPassword from '../components/ForgotPassword';
import { YarnPath } from '../components/Yarn';
import './Login.css';

function YarnBackground() {
  return (
    <svg className="login-bg" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <YarnPath color="lilac" width={13} twist="2 7" d="M-40 140 C120 40 250 250 160 320 S30 230 150 170 S420 140 540 70 S780 -10 940 50" />
      <YarnPath color="pink" width={13} twist="2 7" d="M-40 660 C110 610 230 760 180 830 S60 820 130 750 S320 700 420 960" />
      <YarnPath color="sage" width={13} twist="2 7" d="M1480 300 C1300 260 1330 520 1210 600 S1010 770 1110 830 S1310 770 1230 700 S920 900 720 960" />
      <YarnPath color="butter" width={13} twist="2 7" d="M1080 -40 C1140 110 1300 130 1480 190" />
      <DoodleGroup kind="berry" x={1250} y={40} scale={1.5} />
      <DoodleGroup kind="cheese" x={250} y={560} scale={1.5} />
      <DoodleGroup kind="cookie" x={1000} y={680} scale={1.3} />
    </svg>
  );
}

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, status, login, register } = useAuth();
  // 'login' | 'signup' | 'forgot' (/login?senha=1 abre direto na recuperação)
  const [mode, setMode] = useState(() => (new URLSearchParams(location.search).has('senha') ? 'forgot' : 'login'));
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [form, setForm] = useState({ nome: '', email: '', senha: '' });
  const [aceite, setAceite] = useState(false);
  const [error, setError] = useState('');
  const isLogin = mode === 'login';

  const update = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  // Volta para a página que pediu o login (ex.: /perfil), ou vai para o perfil.
  const destination = location.state?.from || '/perfil';

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isLogin && !aceite) {
      setError('Para criar a conta, aceite os termos de uso e a política de privacidade.');
      return;
    }
    if (!form.email.includes('@') || !form.senha || (!isLogin && (form.senha.length < 8 || !form.nome.trim()))) {
      setError(isLogin
        ? 'Confira o e-mail e a senha.'
        : 'Preencha nome, e-mail e uma senha com pelo menos 8 caracteres.');
      return;
    }
    setError('');
    setBusy(true);
    try {
      if (isLogin) await login(form.email.trim(), form.senha);
      else await register(form.nome.trim(), form.email.trim(), form.senha, aceite);
      navigate(destination, { replace: true });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  const resetDone = (email) => {
    setForm({ ...form, email, senha: '' });
    setNotice('Senha trocada. Entre com a senha nova.');
    setMode('login');
  };

  // Quem já está logado não precisa ver esta tela.
  if (status === 'ready' && user && !busy) return <Navigate to={destination} replace />;

  return (
    <main className="login-page">
      <YarnBackground />

      <Link to="/" className="login-back">
        <svg viewBox="0 0 24 24" className="icon" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg>
        Interlaços
      </Link>

      {mode === 'forgot' ? (
        <div className="login-card">
          <Doodle kind="cowHappy" size={110} className="login-cow" />
          <ForgotPassword initialEmail={form.email} onDone={resetDone} onBack={() => { setMode('login'); setError(''); }} />
        </div>
      ) : (
      <form className="login-card" onSubmit={handleSubmit} noValidate>
        <Doodle kind="cowHappy" size={110} className="login-cow" />

        <h1>{isLogin ? 'Que bom te ver!' : 'Criar conta'}</h1>
        <p className="login-sub">
          {isLogin
            ? 'Entre para acompanhar pedidos e participar da comunidade.'
            : 'Leva menos de um minuto, prometemos.'}
        </p>

        {!isLogin && (
          <div className="field">
            <label htmlFor="nome">Nome</label>
            <input id="nome" className="input" value={form.nome} onChange={update('nome')} placeholder="Como podemos te chamar?" autoComplete="name" />
          </div>
        )}

        <div className="field">
          <label htmlFor="email">E-mail</label>
          <input id="email" type="email" className="input" value={form.email} onChange={update('email')} placeholder="voce@email.com" autoComplete="email" />
        </div>

        <div className="field">
          <label htmlFor="senha">Senha</label>
          <div className="pw-wrap">
            <input
              id="senha"
              type={showPw ? 'text' : 'password'}
              className="input"
              value={form.senha}
              onChange={update('senha')}
              placeholder="Sua senha"
              autoComplete={isLogin ? 'current-password' : 'new-password'}
            />
            <button type="button" className="pw-toggle" onClick={() => setShowPw(!showPw)} aria-pressed={showPw}>
              {showPw ? 'Ocultar' : 'Mostrar'}
            </button>
          </div>
        </div>

        {!isLogin && <p className="muted small pw-hint">Use pelo menos 8 caracteres.</p>}
        {isLogin && <button type="button" className="forgot link-btn" onClick={() => { setMode('forgot'); setError(''); setNotice(''); }}>Esqueci minha senha</button>}
        {!isLogin && (
          <label className="check terms-check">
            <input type="checkbox" checked={aceite} onChange={(e) => setAceite(e.target.checked)} />
            <span>Li e aceito os <Link to="/termos" target="_blank">termos de uso e a política de privacidade</Link>.</span>
          </label>
        )}

        {notice && !error && <p className="saved" role="status">{notice}</p>}
        {error && <p className="form-error" role="alert">{error}</p>}

        <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={busy} aria-busy={busy}>
          {busy ? (isLogin ? 'Entrando…' : 'Criando sua conta…') : (isLogin ? 'Entrar' : 'Criar minha conta')}
        </button>


        <p className="switch">
          {isLogin ? 'Ainda não tem conta?' : 'Já tem conta?'}{' '}
          <button type="button" onClick={() => { setMode(isLogin ? 'signup' : 'login'); setError(''); }}>
            {isLogin ? 'Criar conta' : 'Entrar'}
          </button>
        </p>
      </form>
      )}
    </main>
  );
}
