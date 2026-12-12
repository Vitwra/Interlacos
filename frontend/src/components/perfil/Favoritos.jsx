// Aba "Favoritos".
import { useProducts } from '../../context/ProductsContext';
import { Link } from 'react-router-dom';
import FavoriteButton from '../FavoriteButton';
import ProductArt from '../ProductArt';
import { useAuth } from '../../context/AuthContext';
import Doodle from '../Doodle';
import { useCart } from '../../context/CartContext';
import { formatBRL } from '../../data/products';

export default function Favoritos() {
  const { getProduct } = useProducts();
  const { user } = useAuth();
  const { add, has } = useCart();
  const favorites = user.favorites.map(getProduct).filter(Boolean);

  if (favorites.length === 0) {
    return (
      <>
        <h2 className="panel-title">Favoritos</h2>
        <div className="card order-empty">
          <Doodle kind="berry" size={90} />
          <p className="empty-title">Nenhum favorito ainda</p>
          <p className="muted">Toque no coraçãozinho dos produtos para guardar aqui o que você gostou.</p>
          <Link to="/produtos" className="btn btn-primary">Ver produtos</Link>
        </div>
      </>
    );
  }

  return (
    <>
      <h2 className="panel-title">Favoritos</h2>
      <div className="fav-grid">
        {favorites.map((p) => (
          <article className="card fav" key={p.id}>
            <FavoriteButton product={p} />
            <Link to={`/produtos?categoria=${p.category}`} className="fav-link">
              <span className="fav-thumb" style={{ background: p.bg }}><ProductArt product={p} size="50%" /></span>
              <span className="fav-name">{p.name}</span>
            </Link>
            <span className="muted small fav-maker" title={p.maker}>por {p.maker}</span>
            <div className="fav-foot">
              <span className="price">{formatBRL(p.price)}</span>
              <button type="button" className={`btn ${has(p.id) ? 'btn-added' : 'btn-primary'}`} onClick={() => add(p.id)} disabled={p.stock === 0}>
                {p.stock === 0 ? 'Esgotado' : has(p.id) ? '+1' : 'Adicionar'}
              </button>
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
