import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { TicketsPanel } from '../components/Tickets';
import { useAuth, initialOf } from '../context/AuthContext';
import { Logo } from '../components/Header';
import Doodle from '../components/Doodle';
import { YarnPath } from '../components/Yarn';
import Footer from '../components/Footer';
import { useCart } from '../context/CartContext';
import Pedidos, { useOrders } from '../components/perfil/Pedidos';
import Favoritos from '../components/perfil/Favoritos';
import Enderecos from '../components/perfil/Enderecos';
import Dados from '../components/perfil/Dados';
import './Perfil.css';

const MENU = [
  { id: 'pedidos', label: 'Meus pedidos', dot: 'var(--yarn-pink)' },
  { id: 'favoritos', label: 'Favoritos', dot: 'var(--yarn-butter)' },
  { id: 'atendimento', label: 'Atendimento', dot: 'var(--yarn-lilac)' },
  { id: 'enderecos', label: 'Endereços', dot: 'var(--yarn-sage)' },
  { id: 'dados', label: 'Dados da conta', dot: '#9FC3D6' },
];

function Atendimento({ orders }) {
  return (
    <>
      <h2 className="panel-title">Atendimento</h2>
      <p className="muted">Suas dúvidas, reclamações e sugestões. Veja também as <Link to="/ajuda">perguntas frequentes</Link>.</p>
      <TicketsPanel orders={orders.orders} empty="Você ainda não abriu nenhum chamado." />
    </>
  );
}

const monthYear = (iso) =>
  new Date(iso).toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' }).replace(' de ', ' ');

const PANELS = { pedidos: Pedidos, favoritos: Favoritos, atendimento: Atendimento, enderecos: Enderecos, dados: Dados };

export default function Perfil() {
  const { count } = useCart();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const tab = PANELS[params.get('aba')] ? params.get('aba') : 'pedidos';
  const setTab = (id) => setParams(id === 'pedidos' ? {} : { aba: id }, { replace: true });

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };
  const orders = useOrders();
  const Panel = PANELS[tab];

  return (
    <>
      <header className="site-header container">
        <Logo />
        <nav className="header-actions" aria-label="Atalhos">
          <Link to="/produtos" className="btn btn-ghost">Produtos</Link>
          <Link to="/carrinho" className="btn btn-primary">Carrinho · {count}</Link>
        </nav>
      </header>

      <main className="container profile">
        <section className="greeting">
          <svg className="greeting-yarn" viewBox="0 0 1200 200" preserveAspectRatio="none" aria-hidden="true">
            <YarnPath color="lilac" width={10} shine={false} d="M620 210 C700 120 820 190 900 110 S1040 20 1210 60" />
          </svg>
          <div className="greeting-avatar" aria-hidden="true">{initialOf(user)}</div>
          <div className="greeting-text">
            <h1>Oi, {user.name.split(' ')[0]}!</h1>
            <p className="muted">Cliente desde {monthYear(user.createdAt)}{orders.status === 'ready' ? ` · ${orders.orders.length} ${orders.orders.length === 1 ? 'pedido' : 'pedidos'}` : ''}</p>
          </div>
          <Doodle kind="cowHappy" size={120} className="greeting-cow" />
        </section>

        <div className="profile-layout">
          <nav className="card profile-menu" aria-label="Minha conta">
            {MENU.map((m) => (
              <button
                key={m.id}
                type="button"
                className={`menu-item${tab === m.id ? ' is-active' : ''}`}
                aria-current={tab === m.id ? 'page' : undefined}
                onClick={() => setTab(m.id)}
              >
                <span className="dot" style={{ background: m.dot }} />
                {m.label}
              </button>
            ))}
            {user.role === 'produtora' && (
              <Link to="/produtora" className="menu-item maker-link">
                <span className="dot" style={{ background: 'var(--wine)' }} />
                Área da produtora
              </Link>
            )}
            {user.admin && (
              <Link to="/admin" className="menu-item maker-link">
                <span className="dot" style={{ background: 'var(--brown)' }} />
                Administração
              </Link>
            )}
            <button type="button" className="menu-item logout" onClick={handleLogout}>Sair</button>
          </nav>

          <div className="profile-panel">
            <Panel orders={orders} />
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
