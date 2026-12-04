import Doodle from './Doodle';
import { useProducts } from '../context/ProductsContext';

/** Mostra "carregando" ou o erro do catálogo, com botão de tentar de novo. */
export default function LoadState() {
  const { status, error, reload } = useProducts();
  if (status === 'loading') {
    return <p className="load-state" role="status">Buscando os produtos…</p>;
  }
  return (
    <div className="load-state" role="alert">
      <Doodle kind="cow" size={110} />
      <p className="empty-title">Não deu para carregar os produtos</p>
      <p className="muted">{error}</p>
      <button type="button" className="btn btn-primary" onClick={reload}>Tentar de novo</button>
    </div>
  );
}
