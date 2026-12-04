/** Ícones simples para diferenciar local da produtora, feira e entrega. */
export default function PlaceIcon({ kind }) {
  const paths = {
    casa: <><path d="M4 11l8-6 8 6" /><path d="M6 10v9h12v-9" /><path d="M10 19v-5h4v5" /></>,
    outro: <><path d="M12 21s-6-5.5-6-10a6 6 0 0 1 12 0c0 4.5-6 10-6 10z" /><circle cx="12" cy="11" r="2" /></>,
    feira: <><path d="M3 10l2-5h14l2 5" /><path d="M3 10c0 1.5 1.5 2.5 3 2.5S9 11.5 9 10c0 1.5 1.5 2.5 3 2.5s3-1 3-2.5c0 1.5 1.5 2.5 3 2.5s3-1 3-2.5" /><path d="M5 12.5V20h14v-7.5" /></>,
    entrega: <><path d="M3 7h11v9H3z" /><path d="M14 10h4l3 3v3h-7" /><circle cx="7" cy="17.5" r="1.5" /><circle cx="17" cy="17.5" r="1.5" /></>,
  };
  return (
    <svg className={`place-icon place-${kind}`} viewBox="0 0 24 24" aria-hidden="true">
      {paths[kind] ?? paths.outro}
    </svg>
  );
}
