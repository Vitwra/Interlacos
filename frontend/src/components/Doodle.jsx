// Ilustrações em traço fino e cores terrosas suaves (estilo de caderno de receitas).
// Uso: <Doodle kind="cheese" size={56} />   (size em px ou string CSS, ex.: "58%")
// Classes: .ns = sem contorno; .fine = traço de detalhe, mais fino.

const INK = '#4A3A33';
/** Cor de preenchimento trocável: --d1, --d2… (veja PALETTES); sem variável, a cor padrão. */
const F = (n, color) => ({ fill: `var(--d${n}, ${color})` });

/**
 * Variações de cor de cada desenho de produto. Cada item: [--d1, --d2, --d3].
 * Os cards sorteiam uma e trocam de tempos em tempos (ProductArt).
 */
export const PALETTES = {
  bag: [['#E6C3BE', '#F6EFE4'], ['#C5D3DC', '#F6EFE4'], ['#D3CADB', '#F6EFE4'], ['#E5D29F', '#F6EFE4'], ['#C6D3BE', '#F6EFE4'], ['#DDB49E', '#F6EFE4'], ['#EFE3CC', '#C9A79C']],
  scarf: [['#E6C3BE', '#C99A93'], ['#C5D3DC', '#94AAB8'], ['#D3CADB', '#A898B6'], ['#E5D29F', '#C8AE68'], ['#C6D3BE', '#93A889'], ['#DDB49E', '#B98468']],
  yarn: [['#D3CADB'], ['#E6C3BE'], ['#C6D3BE'], ['#E5D29F'], ['#C5D3DC'], ['#DDB49E'], ['#C99A93'], ['#A898B6']],
  cheese: [['#F3E3B5', '#D9BD72'], ['#EED3A4', '#C99B58'], ['#F6EDD6', '#D6C394'], ['#E9D29A', '#C2A04C']],
  cookie: [['#EAD3AE', '#7C5E45'], ['#E2C394', '#6A4C35'], ['#F1E2C8', '#9A6E5C'], ['#E3BFA0', '#7C5E45']],
  ring: [['#EAD3AE', '#F6EFE4'], ['#E2C394', '#F3E3B5'], ['#F1E2C8', '#E6C3BE'], ['#E3BFA0', '#F6EFE4']],
  berry: [['#D98C8C', '#A9BC9E', '#F3E3B5'], ['#C9706F', '#93A889', '#F6EFE4'], ['#E0A3A0', '#A9BC9E', '#F3E3B5'], ['#B95C5E', '#93A889', '#F3E3B5']],
  carrot: [['#E3A779', '#A9BC9E'], ['#D99464', '#93A889'], ['#E8B78E', '#A9BC9E'], ['#CF8655', '#93A889']],
  jar: [['#E6C3BE', '#F1E2C8', '#B98C84'], ['#C6D3BE', '#F1E2C8', '#839A79'], ['#D3CADB', '#F1E2C8', '#8F7FA0'], ['#C5D3DC', '#F3E3B5', '#7F97A6'], ['#E5D29F', '#EED3A4', '#B08A4E']],
};

const SHAPES = {
  // ---------- produtos ----------
  yarn: (
    <>
      <circle cx="30" cy="34" r="19" style={F(1, '#D3CADB')} />
      <path className="fine" fill="none" d="M14 27c9 3 22 2 33-6M12 36c11 4 25 3 36-6M15 45c10 2 22 0 31-8M23 17c-5 9-6 22-1 33M32 15c-4 10-4 25 1 38M41 19c-3 9-2 20 3 30" />
      <path fill="none" d="M48 40c5 2 9 7 8 13" />
    </>
  ),
  cheese: (
    <>
      <path style={F(1, '#F3E3B5')} d="M8 44 L34 18 Q48 22 56 34 L56 46 Q32 50 8 44Z" />
      <path className="fine" fill="none" d="M8 44 Q32 38 56 34" />
      <ellipse className="ns" cx="24" cy="44" rx="3" ry="2.2" style={F(2, '#D9BD72')} />
      <ellipse className="ns" cx="45" cy="42" rx="2.4" ry="1.8" style={F(2, '#D9BD72')} />
      <ellipse className="ns" cx="38" cy="28" rx="2.2" ry="1.6" style={F(2, '#D9BD72')} />
    </>
  ),
  cookie: (
    <>
      <circle cx="32" cy="32" r="21" style={F(1, '#EAD3AE')} />
      <circle className="fine" cx="32" cy="32" r="16" fill="none" strokeDasharray="1.5 4" />
      {[[24, 25, 2.4], [37, 22, 2], [41, 36, 2.4], [26, 39, 2], [33, 31, 1.6]].map(([x, y, r]) => (
        <circle key={`${x}-${y}`} className="ns" cx={x} cy={y} r={r} style={F(2, '#7C5E45')} />
      ))}
    </>
  ),
  ring: (
    <>
      <circle cx="32" cy="32" r="20" style={F(1, '#EAD3AE')} />
      <circle cx="32" cy="32" r="7.5" style={F(2, '#F6EFE4')} />
      <circle className="fine" cx="32" cy="32" r="13.8" fill="none" strokeDasharray="5 4" />
    </>
  ),
  berry: (
    <>
      <path style={F(1, '#D98C8C')} d="M32 56C18 48 12 36 14 28c2-6 10-8 18-6 8-2 16 0 18 6 2 8-4 20-18 28z" />
      <path style={F(2, '#A9BC9E')} d="M22 22c4-4 7-4 10 0 3-4 6-4 10 0-4 3-16 3-20 0z" />
      <path className="fine" fill="none" d="M32 21v-7" />
      {[[25, 32], [38, 31], [32, 40], [24, 42], [40, 42], [31, 49]].map(([x, y]) => (
        <ellipse key={`${x}-${y}`} className="ns" cx={x} cy={y} rx="0.9" ry="1.5" style={F(3, '#F3E3B5')} />
      ))}
    </>
  ),
  carrot: (
    <>
      <path style={F(1, '#E3A779')} d="M24 22 Q34 17 41 26 L23 58 Q19 61 19 56 Z" />
      <path className="fine" fill="none" d="M28 31l5 2M26 40l4 2M24 49l3 1" />
      <path style={F(2, '#A9BC9E')} d="M33 22c-2-8 0-14 4-16 2 6 1 11-2 16zM36 23c4-6 10-8 15-6-3 5-8 7-13 7z" />
    </>
  ),
  jar: (
    <>
      <path style={F(1, '#E6C3BE')} d="M15 14h34l-3 9H18z" />
      <path className="fine" fill="none" d="M18 19h28" strokeDasharray="2 3" />
      <rect x="18" y="23" width="28" height="31" rx="6" style={F(2, '#F1E2C8')} />
      <rect className="fine" x="23" y="32" width="18" height="13" rx="2" fill="#FBF7EF" />
      <path className="fine" fill="none" style={{ stroke: 'var(--d3, #B98C84)' }} d="M27 37h10M28 41h8" />
    </>
  ),
  bag: (
    <>
      <path fill="none" d="M23 28c0-11 18-11 18 0" />
      <path style={F(1, '#E6C3BE')} d="M14 28h36l-4 26H18z" />
      <path className="fine" fill="none" strokeDasharray="2 3" d="M15.5 35h33M16.5 42h31M17.5 49h29" />
      <path style={F(2, '#F6EFE4')} d="M14 28h36l-1 5H15z" />
    </>
  ),
  scarf: (
    <>
      <path style={F(1, '#E6C3BE')} d="M14 18c10 6 26 6 36 0l2 10c-12 7-28 7-40 0z" />
      <path style={F(2, '#C99A93')} d="M36 27l4 27H30l-2-26z" />
      <path className="fine" fill="none" d="M31 55v5M35 55v5M39 55v5" />
      <path className="fine" fill="none" strokeDasharray="2 3" d="M17 23c10 5 22 5 32 0M33 33l1.5 17" />
    </>
  ),

  // ---------- decoração das laterais ----------
  bunny: (
    <>
      <path fill="#F1E2C8" d="M24 24c-4-7-5-16-1-19 4 2 5 11 4 19zM40 24c4-7 5-16 1-19-4 2-5 11-4 19z" />
      <path className="fine" fill="none" d="M24.5 20c-1.5-4-1.5-9 0-11M39.5 20c1.5-4 1.5-9 0-11" />
      <path fill="#E6C3BE" d="M19 46c0-6 6-9 13-9s13 3 13 9l2 12H17z" />
      <path className="fine" fill="none" strokeDasharray="2 3" d="M18.5 51h27M18 56h28" />
      <circle cx="32" cy="31" r="11" fill="#F1E2C8" />
      <circle className="ns" cx="28" cy="31" r="1.1" fill={INK} />
      <circle className="ns" cx="36" cy="31" r="1.1" fill={INK} />
      <path className="fine" fill="none" d="M31 35h2" />
    </>
  ),
  basket: (
    <>
      <path fill="none" d="M13 30C13 9 51 9 51 30" />
      <ellipse cx="24" cy="28" rx="11" ry="6.5" fill="#EAD3AE" />
      <path className="fine" fill="none" d="M19 26l3 3M24 25l3 3M29 26l2 2" />
      <path fill="#D98C8C" d="M42 33c-6-3-8-7-7-10 1-2 4-3 7-2 3-1 6 0 7 2 1 3-1 7-7 10z" />
      <path fill="#A9BC9E" d="M38 21c2-2 6-2 8 0-2 2-6 2-8 0z" />
      <path fill="#DDC29C" d="M8 31h48l-5 24H13z" />
      <path className="fine" fill="none" d="M9.5 38h45M11 46h42M12.5 53h39M20 31l2 24M32 31v24M44 31l-2 24" />
    </>
  ),
  sign: (
    <>
      <path fill="none" d="M18 40v20M46 40v20" />
      <rect x="6" y="12" width="52" height="30" rx="3" fill="#F1E2C8" />
      <rect className="fine" x="10" y="16" width="44" height="22" rx="2" fill="none" strokeDasharray="2 3" />
      <text className="ns" x="32" y="31" textAnchor="middle" style={{ fontFamily: 'var(--font-title)' }} fontWeight="600" fontSize="10.5" letterSpacing="1" fill={INK}>FEIRA</text>
    </>
  ),
  doll: (
    <>
      <circle cx="19" cy="17" r="4.5" fill="#9C7A5B" />
      <circle cx="45" cy="17" r="4.5" fill="#9C7A5B" />
      <path fill="#C5D3DC" d="M23 34h18l7 20H16z" />
      <path className="fine" fill="none" strokeDasharray="2 3" d="M19 44h26M17.5 49h29" />
      <path fill="none" d="M23 37l-7 8M41 37l7 8M27 54v6M37 54v6" />
      <circle cx="32" cy="23" r="10.5" fill="#F1E2C8" />
      <path fill="#9C7A5B" d="M21.5 22c0-8 5-11 10.5-11s10.5 3 10.5 11c-4-4-7-5-10.5-3-3.5-2-6.5-1-10.5 3z" />
      <circle className="ns" cx="28.5" cy="25" r="1" fill={INK} />
      <circle className="ns" cx="35.5" cy="25" r="1" fill={INK} />
    </>
  ),
  gift: (
    <>
      <rect x="12" y="29" width="40" height="27" rx="2" fill="#D3CADB" />
      <rect x="9" y="22" width="46" height="9" rx="2" fill="#C2B5CF" />
      <path fill="#E6C3BE" d="M29 22h6v34h-6z" />
      <path fill="none" d="M32 22c-5-7-12-8-13-4-1 3 6 4 13 4zM32 22c5-7 12-8 13-4 1 3-6 4-13 4z" />
      <path className="fine" fill="none" strokeDasharray="2 3" d="M14 40h14M36 40h14" />
    </>
  ),
  bread: (
    <>
      <path fill="#EAD3AE" d="M8 41c0-12 11-20 24-20s24 8 24 20c0 5-6 7-24 7S8 46 8 41z" />
      <path className="fine" fill="none" d="M19 31c2 2 3 4 4 7M29 27c2 3 3 6 4 10M40 28c2 3 3 6 3 9" />
      <path fill="#F6EFE4" d="M6 50h52l-4 7H10z" />
      <path className="fine" fill="none" strokeDasharray="2 3" d="M10 53.5h44" />
    </>
  ),

  // ---------- mascote e ícones ----------
  cow: (
    <>
      <path fill="#E6C3BE" d="M16 22c-6 0-10-3-10-6 4-2 8-1 10 2zM48 22c6 0 10-3 10-6-4-2-8-1-10 2z" />
      <path fill="#E5D29F" d="M22 12c-2-4-1-7 1-8 1 3 2 5 3 6zM42 12c2-4 1-7-1-8-1 3-2 5-3 6z" />
      <path fill="#FBF7EF" d="M16 22c0-8 8-12 16-12s16 4 16 12v14c0 10-7 18-16 18s-16-8-16-18z" />
      <path className="ns" fill="#8A766C" d="M34 13c6-1 11 2 12 7-4 2-9 1-12-2z" />
      <ellipse cx="32" cy="44" rx="12" ry="8.5" fill="#E6C3BE" />
      <circle className="ns" cx="27.5" cy="44" r="1.4" fill={INK} />
      <circle className="ns" cx="36.5" cy="44" r="1.4" fill={INK} />
      <circle className="ns" cx="25" cy="29" r="1.8" fill={INK} />
      <circle className="ns" cx="39" cy="29" r="1.8" fill={INK} />
    </>
  ),
  cowHappy: (
    <>
      <path fill="#E6C3BE" d="M16 22c-6 0-10-3-10-6 4-2 8-1 10 2zM48 22c6 0 10-3 10-6-4-2-8-1-10 2z" />
      <path fill="#E5D29F" d="M22 12c-2-4-1-7 1-8 1 3 2 5 3 6zM42 12c2-4 1-7-1-8-1 3-2 5-3 6z" />
      <path fill="#FBF7EF" d="M16 22c0-8 8-12 16-12s16 4 16 12v14c0 10-7 18-16 18s-16-8-16-18z" />
      <path className="ns" fill="#8A766C" d="M34 13c6-1 11 2 12 7-4 2-9 1-12-2z" />
      <ellipse cx="32" cy="44" rx="12" ry="8.5" fill="#E6C3BE" />
      <circle className="ns" cx="27.5" cy="44" r="1.4" fill={INK} />
      <circle className="ns" cx="36.5" cy="44" r="1.4" fill={INK} />
      <path fill="none" d="M22 29q3-3 6 0M36 29q3-3 6 0" />
    </>
  ),
  chat: (
    <>
      <path fill="#C5D3DC" d="M10 16h36a6 6 0 0 1 6 6v14a6 6 0 0 1-6 6H26l-10 9v-9h-6a6 6 0 0 1-6-6V22a6 6 0 0 1 6-6z" />
      <path className="fine" fill="none" d="M14 25h28M14 31h22" />
    </>
  ),
};

export default function Doodle({ kind, size = 56, className = '', style, label, palette }) {
  const shape = SHAPES[kind];
  if (!shape) return null;
  const dim = typeof size === 'number' ? `${size}px` : size;
  const a11y = label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true };
  return (
    <svg
      viewBox="0 0 64 64"
      className={`doodle ${className}`}
      style={{ width: dim, height: typeof size === 'number' ? dim : 'auto', ...paletteVars(palette), ...style }}
      {...a11y}
    >
      {shape}
    </svg>
  );
}

/** [--d1, --d2…] → variáveis CSS. */
export const paletteVars = (palette) => Object.fromEntries((palette ?? []).map((c, i) => [`--d${i + 1}`, c]));

/** Para usar dentro de outro <svg> (ex.: cena da Home). */
export function DoodleGroup({ kind, x = 0, y = 0, scale = 1, rotate = 0 }) {
  const shape = SHAPES[kind];
  if (!shape) return null;
  return (
    <g className="doodle" transform={`translate(${x} ${y}) scale(${scale}) rotate(${rotate} 32 32)`}>
      {shape}
    </g>
  );
}
