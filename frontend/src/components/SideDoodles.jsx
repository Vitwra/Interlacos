import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import Doodle from './Doodle';

// Ilustrações que preenchem as laterais em telas largas (o conteúdo tem no máximo 1240 px).
// Só decoração: ficam atrás de tudo, não recebem clique e somem em telas menores.
// top: posição na altura da janela; x: distância da borda (% da lateral); r: inclinação; s: tamanho relativo.
const LEFT = [
  { kind: 'cheese', top: 7, x: 12, r: -14, s: 0.8 },
  { kind: 'bunny', top: 20, x: 34, r: 6, s: 1.15 },
  { kind: 'basket', top: 42, x: 8, r: -6, s: 1.2 },
  { kind: 'sign', top: 64, x: 30, r: 4, s: 1.15 },
  { kind: 'jar', top: 85, x: 12, r: -8, s: 0.85 },
];
const RIGHT = [
  { kind: 'gift', top: 6, x: 30, r: 8, s: 1 },
  { kind: 'yarn', top: 25, x: 8, r: -10, s: 0.85 },
  { kind: 'doll', top: 43, x: 30, r: 4, s: 1.25 },
  { kind: 'carrot', top: 66, x: 12, r: 16, s: 0.85 },
  { kind: 'bread', top: 83, x: 30, r: -6, s: 1.1 },
];

function Column({ side, items }) {
  return (
    <div className={`side-doodles side-${side}`}>
      {items.map((d, i) => (
        <span
          key={d.kind}
          className="side-doodle"
          style={{ top: `${d.top}vh`, [side]: `${d.x}%`, '--r': `${d.r}deg`, '--s': d.s, animationDelay: `${-i * 1.7}s` }}
        >
          <Doodle kind={d.kind} size="100%" />
        </span>
      ))}
    </div>
  );
}

// a página inicial e a de login já têm as próprias ilustrações
const WITHOUT = ['/', '/login'];

/** Esconde cada desenho que o rodapé alcançaria (some inteiro, em vez de ficar cortado). */
function useHideUnderFooter(ref, active) {
  useEffect(() => {
    if (!active) return undefined;
    let frame = 0;
    const update = () => {
      frame = 0;
      const footer = document.querySelector('.site-footer');
      const top = footer ? footer.getBoundingClientRect().top : Infinity;
      ref.current?.querySelectorAll('.side-doodle').forEach((el) => {
        // posição sem o balanço: usa o topo e a altura do próprio elemento
        const r = el.getBoundingClientRect();
        el.classList.toggle('is-under-footer', r.bottom + 16 > top);
      });
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    const observer = new MutationObserver(schedule); // a página muda de altura ao carregar
    observer.observe(document.body, { childList: true, subtree: true });
    return () => {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [ref, active]);
}

export default function SideDoodles() {
  const { pathname } = useLocation();
  const ref = useRef(null);
  const show = !WITHOUT.includes(pathname);
  useHideUnderFooter(ref, show);
  if (!show) return null;
  return (
    <div aria-hidden="true" ref={ref}>
      <Column side="left" items={LEFT} />
      <Column side="right" items={RIGHT} />
    </div>
  );
}
