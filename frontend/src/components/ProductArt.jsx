import { useEffect, useState } from 'react';
import Doodle, { PALETTES } from './Doodle';

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Variações do desenho que contrastam com o fundo do card (a cor principal não pode ser igual ao fundo). */
const optionsFor = (kind, bg) => {
  const all = PALETTES[kind] ?? [];
  const usable = all.filter((p) => p[0].toLowerCase() !== bg?.toLowerCase());
  return usable.length ? usable : all;
};
const pick = (list, not) => {
  if (list.length < 2) return list[0];
  let next;
  do next = list[Math.floor(Math.random() * list.length)]; while (next === not);
  return next;
};

/**
 * Sorteia uma variação de cor e troca, de vez em quando, para outra (intervalo aleatório,
 * para os cards não mudarem todos juntos). Com "reduzir movimento" ligado no sistema, não troca.
 */
function useAlternatingPalette(kind, bg) {
  const [palette, setPalette] = useState(() => pick(optionsFor(kind, bg)));
  useEffect(() => {
    const list = optionsFor(kind, bg);
    setPalette((p) => (list.includes(p) ? p : pick(list)));
    if (list.length < 2 || reducedMotion()) return undefined;
    let timer;
    const schedule = () => {
      timer = setTimeout(() => { setPalette((p) => pick(list, p)); schedule(); }, 5000 + Math.random() * 7000);
    };
    schedule();
    return () => clearTimeout(timer);
  }, [kind, bg]);
  return palette;
}

/** Foto do produto, se a produtora enviou uma; senão, o desenho colorido. */
export default function ProductArt({ product, size, photo = product.photo }) {
  const palette = useAlternatingPalette(product.kind, product.bg);
  if (photo) {
    return <img className="product-photo" src={photo} alt={product.name} loading="lazy" decoding="async" />;
  }
  return <Doodle kind={product.kind} size={size} palette={palette} className="doodle-alt" />;
}
