// Fios de crochê em SVG: uma linha base, a torção (listras) e um brilho fino.

export const YARN_COLORS = {
  pink: ['var(--yarn-pink)', 'var(--yarn-pink-d)'],
  lilac: ['var(--yarn-lilac)', 'var(--yarn-lilac-d)'],
  sage: ['var(--yarn-sage)', 'var(--yarn-sage-d)'],
  butter: ['var(--yarn-butter)', 'var(--yarn-butter-d)'],
};

/** Um fio desenhado num caminho `d`. Use dentro de um <svg>. */
export function YarnPath({ d, color = 'pink', width = 10, shine = true, twist = '2 6' }) {
  const [base, dark] = YARN_COLORS[color] ?? YARN_COLORS.pink;
  return (
    <>
      <path className="yarn" d={d} stroke={base} strokeWidth={width} />
      <path className="yarn-twist" d={d} stroke={dark} strokeWidth={width} strokeDasharray={twist} />
      {shine && (
        <path className="yarn-shine" d={d} stroke="#fff" strokeWidth={Math.max(2, width / 4)} strokeDasharray="8 14" />
      )}
    </>
  );
}

const DIVIDER_PATHS = [
  'M0 20 C120 4 240 36 360 20 S600 4 720 20 S960 36 1080 20 S1320 4 1440 20',
  'M0 22 C160 36 300 6 480 20 S760 36 960 18 S1260 4 1440 22',
  'M0 18 C140 34 280 4 420 20 S700 34 860 18 S1160 6 1440 20',
  'M0 20 C200 6 360 34 560 20 S920 6 1100 22 S1340 32 1440 18',
];

/** Divisória ondulada de largura total entre seções. */
export function YarnDivider({ color = 'pink', variant = 0 }) {
  return (
    <svg className="yarn-divider" viewBox="0 0 1440 40" preserveAspectRatio="none" aria-hidden="true">
      <YarnPath d={DIVIDER_PATHS[variant % DIVIDER_PATHS.length]} color={color} />
    </svg>
  );
}

/** Sublinhado curtinho de fio (aba ativa). */
export function YarnUnderline({ color = 'pink' }) {
  return (
    <svg className="yarn-underline" viewBox="0 0 100 14" preserveAspectRatio="none" aria-hidden="true">
      <YarnPath d="M4 7 C20 1 34 13 50 7 S80 1 96 7" color={color} width={7} shine={false} twist="1.5 4" />
    </svg>
  );
}

/**
 * Barra de progresso em forma de fio (0–100). O fio colorido tem a largura toda e é recortado
 * até `value`: assim ele segue exatamente a mesma onda do pontilhado de baixo.
 */
export function YarnProgress({ value, color = 'sage' }) {
  const d = 'M4 10 C60 2 110 18 200 10 S340 2 396 10';
  const pct = Math.min(100, Math.max(0, value));
  return (
    <div className="yarn-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
      <svg viewBox="0 0 400 20" preserveAspectRatio="none" aria-hidden="true">
        <path className="yarn" d={d} stroke="#EADFCF" strokeWidth="5" strokeDasharray="1 8" />
      </svg>
      <svg className="yarn-progress-fill" viewBox="0 0 400 20" preserveAspectRatio="none" aria-hidden="true" style={{ clipPath: `inset(0 ${100 - pct}% 0 0)` }}>
        <YarnPath d={d} color={color} width={9} shine={false} />
      </svg>
    </div>
  );
}
