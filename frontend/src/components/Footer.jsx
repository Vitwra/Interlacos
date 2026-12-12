import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Doodle from './Doodle';

/** Rodapé com atalhos úteis: comprar, ajuda e área de cada tipo de conta. */
export default function Footer() {
  const { user } = useAuth();
  const isMaker = user?.role === 'produtora';

  return (
    <footer className="site-footer">
      <div className="container footer-grid">
        <div className="footer-brand">
          <Link to="/" className="footer-logo"><Doodle kind="yarn" size={30} /> Interlaços</Link>
          <p>Feira on-line de pequenas produtoras de João Monlevade e região. Você paga direto para quem fez, no encontro.</p>
          <div className="footer-actions">
            <Link to="/ajuda#tk-title" className="btn btn-primary">Fale com a gente</Link>
            <button type="button" className="btn btn-ghost" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
              Voltar ao topo ↑
            </button>
          </div>
        </div>

        <nav className="footer-col" aria-label="Comprar">
          <h2>Comprar</h2>
          <Link to="/produtos">Todos os produtos</Link>
          <Link to="/produtoras">Conheça as produtoras</Link>
          <Link to="/feiras">Feiras e locais de retirada</Link>
          <Link to="/carrinho">Meu carrinho</Link>
          <Link to={user ? '/perfil' : '/login'}>{user ? 'Meus pedidos' : 'Entrar ou criar conta'}</Link>
        </nav>

        <nav className="footer-col" aria-label="Ajuda">
          <h2>Ajuda</h2>
          <Link to="/ajuda#faq-title">Perguntas frequentes</Link>
          <Link to="/ajuda#tk-title">Problema com um pedido</Link>
          <Link to="/forum">Fórum da comunidade</Link>
          <Link to="/termos">Termos e privacidade</Link>
        </nav>

        <nav className="footer-col" aria-label="Produtoras">
          <h2>Produtoras</h2>
          {isMaker
            ? <Link to="/produtora">Minha área de produtora</Link>
            : <Link to="/ajuda#faq-title">Como vender aqui</Link>}
          <Link to="/impacto">Impacto na comunidade</Link>
          <Link to="/feiras">Agenda de feiras</Link>
          {user?.admin && <Link to="/admin">Administração</Link>}
        </nav>
      </div>
      <p className="footer-note container">
        <strong>Interlaços</strong> · feito com carinho, ponto por ponto · Sem comissão: o valor vai inteiro para a produtora.
      </p>
    </footer>
  );
}
