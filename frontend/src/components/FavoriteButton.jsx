import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

/** Coraçãozinho de favoritar. Sem login, leva para o login e volta. */
export default function FavoriteButton({ product, className = '' }) {
  const { user, isFavorite, toggleFavorite } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [error, setError] = useState('');
  const on = isFavorite(product.id);

  const handleClick = async () => {
    if (!user) {
      navigate('/login', { state: { from: location.pathname + location.search } });
      return;
    }
    setError('');
    try {
      await toggleFavorite(product.id);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <button
      type="button"
      className={`fav-btn${on ? ' is-on' : ''} ${className}`}
      onClick={handleClick}
      aria-pressed={on}
      aria-label={on ? `Tirar ${product.name} dos favoritos` : `Favoritar ${product.name}`}
      title={error || (on ? 'Nos seus favoritos' : 'Favoritar')}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />
      </svg>
    </button>
  );
}
