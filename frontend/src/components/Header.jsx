import { Link, NavLink } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { useAuth, initialOf } from '../context/AuthContext';
import Doodle from './Doodle';
import './components.css';

export function Logo() {
  return (
    <Link to="/" className="logo">
      <Doodle kind="yarn" size={42} />
      <span>Interlaços</span>
    </Link>
  );
}

export function CartIcon() {
  return (
    <svg viewBox="0 0 24 24" className="icon" aria-hidden="true">
      <path d="M3 4h2l2.2 10.2a2 2 0 0 0 2 1.6h7.6a2 2 0 0 0 2-1.5L20.5 8H6.2" />
      <circle cx="10" cy="20" r="1.4" />
      <circle cx="17" cy="20" r="1.4" />
    </svg>
  );
}

/** Avatar com a inicial de quem está logado, ou o botão "Entrar". */
export function AccountLink() {
  const { user, status } = useAuth();
  if (status === 'checking') return <span className="avatar" aria-hidden="true" />;
  if (!user) return <Link to="/login" className="btn btn-primary">Entrar</Link>;
  return (
    <Link to="/perfil" className="avatar" aria-label={`Meu perfil (${user.name})`} title={user.name}>
      {initialOf(user)}
    </Link>
  );
}

export default function Header({ showNav = true }) {
  const { count } = useCart();
  return (
    <header className="site-header container">
      <Logo />
      {showNav && (
        <nav className="site-nav" aria-label="Principal">
          <Link to="/#sobre">Sobre</Link>
          <NavLink to="/produtos">Produtos</NavLink>
          <NavLink to="/produtoras">Produtoras</NavLink>
          <NavLink to="/feiras">Feiras</NavLink>
          <NavLink to="/forum">Fórum</NavLink>
          <NavLink to="/impacto">Impacto</NavLink>
          <NavLink to="/ajuda">Ajuda</NavLink>
        </nav>
      )}
      <div className="header-actions">
        <Link to="/carrinho" className="icon-btn" aria-label={`Carrinho, ${count} itens`}>
          <CartIcon />
          {count > 0 && <span className="badge">{count}</span>}
        </Link>
        <AccountLink />
      </div>
    </header>
  );
}
