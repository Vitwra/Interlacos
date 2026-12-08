import { useState } from 'react';

// Contas criadas por `npm run demo` (a senha é pública: está no README).
const ACCOUNTS = [
  ['Cliente', 'mariana@exemplo.test'],
  ['Produtora', 'boavista@exemplo.test'],
  ['Administração', 'admin@exemplo.test'],
];

/** Aviso da demonstração no GitHub Pages: tudo roda no navegador e os dados ficam só aqui. */
export default function DemoBanner() {
  const [open, setOpen] = useState(false);

  const reset = async () => {
    const { resetDemo } = await import('virtual:demo');
    resetDemo();
    window.location.assign(import.meta.env.BASE_URL);
  };

  return (
    <aside className="demo-banner" aria-label="Demonstração">
      <p>
        <b>Demonstração:</b> o sistema roda inteiro no seu navegador e o que você fizer fica salvo só aqui.{' '}
        <button type="button" className="link-btn" onClick={() => setOpen(!open)} aria-expanded={open}>
          {open ? 'Fechar' : 'Contas para testar'}
        </button>
      </p>
      {open && (
        <div className="demo-banner-more">
          <ul>
            {ACCOUNTS.map(([papel, email]) => <li key={email}><b>{papel}:</b> {email}</li>)}
          </ul>
          <p>Senha de todas: <code>interlacos123</code>. Ou crie a sua conta.</p>
          <button type="button" className="btn btn-ghost btn-sm" onClick={reset}>Recomeçar com os dados originais</button>
        </div>
      )}
    </aside>
  );
}
