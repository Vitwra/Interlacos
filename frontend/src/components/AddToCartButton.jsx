import { useEffect, useRef, useState } from 'react';
import { useCart } from '../context/CartContext';

/** Quanto tempo o botão fica em "Adicionado ✓" antes de voltar a "Adicionar". */
export const ADDED_FEEDBACK_MS = 2000;

const LABELS = ['Adicionar', 'Adicionado ✓', 'No carrinho', 'Esgotado'];

/**
 * Botão "Adicionar" do catálogo e dos favoritos. Ao clicar, mostra "Adicionado ✓" por um instante
 * e volta ao normal. O tamanho é sempre o do texto mais largo, então o botão não cresce nem pula.
 */
export default function AddToCartButton({ product, className = '' }) {
  const { add, qtyOf } = useCart();
  const [justAdded, setJustAdded] = useState(false);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  const soldOut = product.stock === 0;
  const atLimit = !soldOut && qtyOf(product.id) >= product.stock;
  const label = soldOut ? 'Esgotado' : justAdded ? 'Adicionado ✓' : atLimit ? 'No carrinho' : 'Adicionar';

  const onClick = () => {
    add(product.id);
    setJustAdded(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setJustAdded(false), ADDED_FEEDBACK_MS);
  };

  return (
    <button
      type="button"
      className={`btn add-btn ${justAdded ? 'btn-added' : 'btn-primary'} ${className}`}
      onClick={onClick}
      disabled={soldOut || (atLimit && !justAdded)}
      aria-label={soldOut || atLimit ? undefined : `Adicionar ${product.name} ao carrinho`}
    >
      {/* todos os textos ocupam a mesma célula; só o atual aparece */}
      {LABELS.map((text) => (
        <span key={text} className="add-btn-label" aria-hidden={text !== label} data-on={text === label}>{text}</span>
      ))}
      <span className="sr-only" role="status">{justAdded ? `${product.name} foi para o carrinho` : ''}</span>
    </button>
  );
}
