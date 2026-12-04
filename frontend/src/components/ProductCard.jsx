import { useCart } from '../context/CartContext';
import { useProducts } from '../context/ProductsContext';
import { formatBRL } from '../data/products';
import ProductArt from './ProductArt';
import FavoriteButton from './FavoriteButton';

/** Card do catálogo. `highlighted` mostra a moldura de fio. */
export default function ProductCard({ product, highlighted = false, onHighlight }) {
  const { has, add, qtyOf } = useCart();
  const maker = useProducts().getMaker(product.maker);
  const added = has(product.id);
  const soldOut = product.stock === 0;
  const atLimit = !soldOut && qtyOf(product.id) >= product.stock;

  return (
    <article className={`product-card${highlighted ? ' is-highlighted' : ''}`}>
      <svg className="yarn-frame" aria-hidden="true">
        <rect className="yarn-frame-base" />
        <rect className="yarn-frame-twist" />
        <circle cx="10" cy="10" r="8" />
      </svg>

      <FavoriteButton product={product} />
      <button
        type="button"
        className="product-thumb"
        style={{ background: product.bg }}
        onClick={onHighlight}
        aria-label={`Destacar ${product.name}`}
        aria-pressed={highlighted}
      >
        <span className="chip product-tag">{product.tag}</span>
        <ProductArt product={product} size="56%" />
      </button>

      <h3 className="product-name">{product.name}</h3>
      <p className="product-desc">{product.desc}</p>
      <p className="product-maker">
        por {product.maker}
        {maker?.avaliacao?.total > 0 && (
          <span className="maker-rating" title={`${maker.avaliacao.total} ${maker.avaliacao.total === 1 ? 'avaliação' : 'avaliações'}`}>
            {' '}· <span aria-hidden="true">★</span> {maker.avaliacao.media.toLocaleString('pt-BR', { minimumFractionDigits: 1 })}
            <span className="sr-only"> de 5, {maker.avaliacao.total} {maker.avaliacao.total === 1 ? 'avaliação' : 'avaliações'}</span>
          </span>
        )}
      </p>
      {maker && (
        <p className={`delivery-tag${maker.fazEntrega ? ' is-on' : ''}`}>
          {maker.fazEntrega
            ? `Entrega · ${maker.taxaEntrega ? formatBRL(maker.taxaEntrega) : 'grátis'}`
            : 'Só retirada'}
          {maker.pontos.length > 0 && maker.fazEntrega && ' ou retirada'}
        </p>
      )}

      <div className="product-foot">
        <span className="price">{formatBRL(product.price)}</span>
        <button
          type="button"
          className={`btn ${added ? 'btn-added' : 'btn-primary'}`}
          onClick={() => add(product.id)}
          disabled={soldOut || atLimit}
        >
          {soldOut ? 'Esgotado' : atLimit ? 'Tudo no carrinho' : added ? 'Adicionar +1' : 'Adicionar'}
        </button>
      </div>
    </article>
  );
}
