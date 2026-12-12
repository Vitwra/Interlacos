import { Link } from 'react-router-dom';
import Header from '../components/Header';
import Footer from '../components/Footer';
import Doodle from '../components/Doodle';
import LoadState from '../components/LoadState';
import { useProducts } from '../context/ProductsContext';
import { CATEGORIES } from '../data/products';
import { makerSummaries } from '../data/catalog';
import { fairWhen } from '../data/pickup';
import './Perfil.css';
import './Produtoras.css';

const categoryLabel = (id) => CATEGORIES.find((c) => c.id === id)?.label ?? id;

/** Lista pública das produtoras (RF06); cada card leva à página dela (catálogo filtrado). */
export default function Produtoras() {
  const { makers, products, fairs, status } = useProducts();
  const list = makerSummaries(makers, products, fairs);

  return (
    <>
      <Header />
      <main className="container profile">
        <section className="greeting makers-greeting">
          <div className="greeting-text">
            <p className="kicker">Quem faz</p>
            <h1>Produtoras</h1>
            <p className="muted">Conheça quem produz, o que cada uma vende e onde encontrar.</p>
          </div>
          <Doodle kind="yarn" size={110} className="greeting-cow" />
        </section>

        {status !== 'ready' ? <LoadState /> : list.length === 0 ? (
          <div className="card order-empty"><p className="empty-title">Nenhuma produtora ainda</p><p className="muted">Volte em breve!</p></div>
        ) : (
          <ul className="makers-grid">
            {list.map((m) => {
              const nota = m.avaliacao?.total > 0 ? m.avaliacao : null;
              const href = `/produtos?produtora=${encodeURIComponent(m.name)}`;
              return (
                <li key={m.name} className="card maker-card">
                  {m.foto
                    ? <img src={m.foto} alt="" className="maker-card-photo" />
                    : <span className="maker-card-photo is-empty" aria-hidden="true"><Doodle kind="yarn" size={44} /></span>}
                  <div className="maker-card-body">
                    <h2><Link to={href}>{m.name}</Link></h2>
                    <p className="muted small">
                      {nota && <><span className="maker-rating">★ {nota.media.toLocaleString('pt-BR', { minimumFractionDigits: 1 })}</span> · </>}
                      {m.produtos === 0 ? 'Sem produtos à venda agora' : `${m.disponiveis} de ${m.produtos} ${m.produtos === 1 ? 'produto disponível' : 'produtos disponíveis'}`}
                    </p>
                    {m.categorias.length > 0 && <p className="small">{m.categorias.map(categoryLabel).join(' · ')}</p>}
                    {m.bio && <p className="maker-card-bio">{m.bio}</p>}
                    {m.feiras[0] && <p className="small"><b>Próxima feira:</b> {m.feiras[0].nome} · {fairWhen(m.feiras[0])}</p>}
                    <Link to={href} className="btn btn-ghost maker-card-link">Ver produtos</Link>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </main>
      <Footer />
    </>
  );
}
