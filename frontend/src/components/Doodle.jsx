// Ilustrações em traço arredondado e cores pastel.
// Uso: <Doodle kind="cheese" size={56} />   (size em px ou string CSS, ex.: "58%")

const INK = '#4A3A33';

const SHAPES = {
  yarn: (
    <>
      <circle cx="32" cy="34" r="20" fill="#DCCBF0" />
      <path fill="none" d="M16 26c8 4 22 4 32-4M13 36c10 6 26 6 38-4M18 48c8-14 20-24 30-26M24 15c-4 10-4 26 2 38" />
      <path fill="none" d="M50 44c6 4 8 10 4 14" />
    </>
  ),
  cheese: (
    <>
      <path fill="#FFF3C9" d="M8 44 L34 18 Q48 22 56 34 L56 46 Q32 50 8 44Z" />
      <path fill="none" d="M8 44 Q32 38 56 34" />
      <circle className="ns" cx="24" cy="44" r="3" fill="#E6C96E" />
      <circle className="ns" cx="44" cy="42" r="2.6" fill="#E6C96E" />
      <circle className="ns" cx="38" cy="28" r="2.4" fill="#E6C96E" />
    </>
  ),
  cow: (
    <>
      <path fill="#F6CCD8" d="M16 22c-6 0-10-3-10-6 4-2 8-1 10 2zM48 22c6 0 10-3 10-6-4-2-8-1-10 2z" />
      <path fill="#F7E7B0" d="M22 12c-2-4-1-7 1-8 1 3 2 5 3 6zM42 12c2-4 1-7-1-8-1 3-2 5-3 6z" />
      <path fill="#FFFFFF" d="M16 22c0-8 8-12 16-12s16 4 16 12v14c0 10-7 18-16 18s-16-8-16-18z" />
      <path className="ns" fill="#8A766C" d="M34 13c6-1 11 2 12 7-4 2-9 1-12-2z" />
      <ellipse cx="32" cy="44" rx="12" ry="8.5" fill="#F6CCD8" />
      <circle className="ns" cx="27.5" cy="44" r="1.6" fill={INK} />
      <circle className="ns" cx="36.5" cy="44" r="1.6" fill={INK} />
      <circle className="ns" cx="25" cy="29" r="2.1" fill={INK} />
      <circle className="ns" cx="39" cy="29" r="2.1" fill={INK} />
      <circle className="ns" cx="20" cy="35" r="2.6" fill="#F6CCD8" />
      <circle className="ns" cx="44" cy="35" r="2.6" fill="#F6CCD8" />
    </>
  ),
  cowHappy: (
    <>
      <path fill="#F6CCD8" d="M16 22c-6 0-10-3-10-6 4-2 8-1 10 2zM48 22c6 0 10-3 10-6-4-2-8-1-10 2z" />
      <path fill="#F7E7B0" d="M22 12c-2-4-1-7 1-8 1 3 2 5 3 6zM42 12c2-4 1-7-1-8-1 3-2 5-3 6z" />
      <path fill="#FFFFFF" d="M16 22c0-8 8-12 16-12s16 4 16 12v14c0 10-7 18-16 18s-16-8-16-18z" />
      <path className="ns" fill="#8A766C" d="M34 13c6-1 11 2 12 7-4 2-9 1-12-2z" />
      <ellipse cx="32" cy="44" rx="12" ry="8.5" fill="#F6CCD8" />
      <circle className="ns" cx="27.5" cy="44" r="1.6" fill={INK} />
      <circle className="ns" cx="36.5" cy="44" r="1.6" fill={INK} />
      <path fill="none" d="M22 29q3-3 6 0M36 29q3-3 6 0" />
      <circle className="ns" cx="20" cy="35" r="2.6" fill="#F6CCD8" />
      <circle className="ns" cx="44" cy="35" r="2.6" fill="#F6CCD8" />
    </>
  ),
  cookie: (
    <>
      <circle cx="32" cy="32" r="22" fill="#FBE9CC" />
      <circle className="ns" cx="24" cy="25" r="3" fill="#9C7A5B" />
      <circle className="ns" cx="37" cy="21" r="2.6" fill="#9C7A5B" />
      <circle className="ns" cx="41" cy="36" r="3" fill="#9C7A5B" />
      <circle className="ns" cx="26" cy="40" r="2.6" fill="#9C7A5B" />
      <circle className="ns" cx="33" cy="31" r="2" fill="#9C7A5B" />
    </>
  ),
  ring: (
    <>
      <circle cx="32" cy="32" r="21" fill="#FFFFFF" />
      <circle cx="32" cy="32" r="8" fill="#F6CCD8" />
      <path fill="none" d="M18 22l3 2M44 20l-2 3M46 40l-3-1M20 43l3-2" />
    </>
  ),
  berry: (
    <>
      <path fill="#FBD9E3" d="M32 56C18 48 12 36 14 28c2-6 10-8 18-6 8-2 16 0 18 6 2 8-4 20-18 28z" />
      <path fill="#CFE0CC" d="M22 22c4-4 7-4 10 0 3-4 6-4 10 0-4 3-16 3-20 0z" />
      <path fill="none" d="M32 21v-7" />
      {[[25, 32], [38, 31], [32, 40], [24, 42], [40, 42]].map(([x, y]) => (
        <ellipse key={`${x}-${y}`} className="ns" cx={x} cy={y} rx="1.2" ry="1.8" fill="#C9849A" />
      ))}
    </>
  ),
  carrot: (
    <>
      <path fill="#F8C9A8" d="M24 22 Q34 17 41 26 L23 58 Q19 61 19 56 Z" />
      <path fill="none" d="M27 32l5 2M25 42l4 2" />
      <path fill="#CFE0CC" d="M33 22c-2-8 0-14 4-16 2 6 1 11-2 16zM36 23c4-6 10-8 15-6-3 5-8 7-13 7z" />
    </>
  ),
  jar: (
    <>
      <path fill="#F6CCD8" d="M16 15h32l-2 8H18z" />
      <rect x="18" y="23" width="28" height="31" rx="7" fill="#FBE9CC" />
      <rect x="23" y="32" width="18" height="13" rx="3" fill="#FFFFFF" />
      <path className="ns" fill="#C9849A" d="M32 42c-4-3-5-5-3-7 1-1 3 0 3 1 0-1 2-2 3-1 2 2 1 4-3 7z" />
    </>
  ),
  bag: (
    <>
      <path fill="none" d="M23 28c0-11 18-11 18 0" />
      <path fill="#FFFFFF" d="M14 28h36l-4 26H18z" />
      <path fill="none" strokeDasharray="2 4" d="M16 34h32" />
      <path fill="#FFFFFF" d="M27 42c-2-6-1-10 1-10 2 0 3 4 2 10zM35 42c-1-6 0-10 2-10 2 0 3 4 1 10z" />
      <circle cx="32" cy="46" r="5.5" fill="#FFFFFF" />
      <circle className="ns" cx="30" cy="45.5" r="1" fill={INK} />
      <circle className="ns" cx="34" cy="45.5" r="1" fill={INK} />
    </>
  ),
  scarf: (
    <>
      <path fill="#FFFFFF" d="M14 18c10 6 26 6 36 0l2 10c-12 7-28 7-40 0z" />
      <path fill="#FFFFFF" d="M36 27l4 27H30l-2-26z" />
      <path fill="none" d="M31 55v5M35 55v5M39 55v5" />
      <path fill="none" strokeDasharray="2 4" d="M17 23c10 5 22 5 32 0" />
    </>
  ),
  chat: (
    <>
      <path fill="#CFE3EE" d="M10 16h36a6 6 0 0 1 6 6v14a6 6 0 0 1-6 6H26l-10 9v-9h-6a6 6 0 0 1-6-6V22a6 6 0 0 1 6-6z" />
      <circle className="ns" cx="20" cy="29" r="2.4" fill={INK} />
      <circle className="ns" cx="28" cy="29" r="2.4" fill={INK} />
      <circle className="ns" cx="36" cy="29" r="2.4" fill={INK} />
    </>
  ),
};

export default function Doodle({ kind, size = 56, className = '', style, label }) {
  const shape = SHAPES[kind];
  if (!shape) return null;
  const dim = typeof size === 'number' ? `${size}px` : size;
  const a11y = label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true };
  return (
    <svg
      viewBox="0 0 64 64"
      className={`doodle ${className}`}
      style={{ width: dim, height: typeof size === 'number' ? dim : 'auto', ...style }}
      {...a11y}
    >
      {shape}
    </svg>
  );
}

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
