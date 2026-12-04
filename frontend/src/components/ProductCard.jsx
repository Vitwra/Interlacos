import { useCart } from '../context/CartContext';
import { useProducts } from '../context/ProductsContext';
import { formatBRL } from '../data/products';
import ProductArt from './ProductArt';
import FavoriteButton from './FavoriteButton';
import { fairWhen } from '../data/pickup';

/** Card do catálogo. `highlighted` mostra a moldura de fio. */
export default function ProductCard({ product, highlighted = false, onHighlight }) {
  const { has, add, qtyOf } = useCart();
  const { getMaker, fairsOf } = useProducts();
  const maker = getMaker(product.maker);
  const added = has(product.id);
  const soldOut = product.stock === 0;
  const lastOnes = !soldOut && product.stock <= 3;
  const atLimit = !soldOut && qtyOf(product.id) >= product.stock;
  // esgotou no site: se a produtora vai a uma feira, ainda dá para procurar lá
  const nextFair = soldOut ? fairsOf(product.maker)[0] : null;

  return (
    <article className={`product-card${highlighted ? ' is-highlighted' : ''}${soldOut ? ' is-sold-out' : ''}`}>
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
        {soldOut && <span className="sold-out-ribbon">Esgotado no site</span>}
        {lastOnes && <span className="chip last-ones">{product.stock === 1 ? 'Última unidade' : `Últimas ${product.stock}`}</span>}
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

      {soldOut && (
        <p className="sold-out-note">
          {nextFair
            ? <>Procure na feira: <strong>{nextFair.nome}</strong>, {fairWhen(nextFair)}.</>
            : 'A produtora repõe quando tiver mais.'}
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
