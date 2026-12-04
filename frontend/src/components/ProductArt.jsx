import Doodle from './Doodle';

/** Foto do produto, se a produtora enviou uma; senão, o desenho. */
export default function ProductArt({ product, size, photo = product.photo }) {
  if (photo) {
    return <img className="product-photo" src={photo} alt={product.name} loading="lazy" decoding="async" />;
  }
  return <Doodle kind={product.kind} size={size} />;
}
