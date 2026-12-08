// Grupo de uma produtora no carrinho.
import { useCart } from '../../context/CartContext';
import { formatBRL } from '../../data/products';
import ProductArt from '../ProductArt';
import ReceiveChoice from './ReceiveChoice';

/** Itens de uma produtora no carrinho, com quantidade e como receber. */
export default function CartGroup({ maker, info, lines, fairs, choice, onChoose }) {
  const { setQty } = useCart();
  return (
    <section className="card cart-group">
      <div className="cart-group-head">
        <h2>{maker}</h2>
        <span className="muted">{info?.nota}</span>
      </div>
      {lines.map(({ product: p, qty }) => (
        <div className="cart-line" key={p.id}>
          <div className="cart-thumb" style={{ background: p.bg }}>
            <ProductArt product={p} size={64} />
          </div>
          <div className="cart-info">
            <div className="cart-name">{p.name}</div>
            <div className="muted small">{p.desc}</div>
            {p.perishable && <span className="chip perish">Perecível</span>}
            {qty >= p.stock && <span className="chip stock-max">{p.stock === 1 ? 'Última unidade' : `Últimas ${p.stock} unidades`}</span>}
          </div>
          <div className="qty">
            <button type="button" onClick={() => setQty(p.id, qty - 1)} aria-label={`Diminuir ${p.name}`}>−</button>
            <span aria-live="polite">{qty}</span>
            <button type="button" onClick={() => setQty(p.id, qty + 1)} disabled={qty >= p.stock} aria-label={`Aumentar ${p.name}`}>+</button>
          </div>
          <div className="cart-total">{formatBRL(p.price * qty)}</div>
        </div>
      ))}
      <ReceiveChoice
        maker={info}
        fairs={fairs}
        name={maker}
        value={choice}
        onChange={onChoose}
      />
    </section>
  );
}
