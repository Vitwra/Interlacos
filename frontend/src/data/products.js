// Os produtos vêm da API (GET /api/produtos), via context/ProductsContext.jsx.
// Aqui ficam só as categorias (com as cores da interface) e a formatação de preço.

export const CATEGORIES = [
  { id: 'todos', label: 'Todos' },
  { id: 'bolsas', label: 'Bolsas', color: 'var(--sky)' },
  { id: 'roupas', label: 'Roupas', color: 'var(--peach)' },
  { id: 'itens', label: 'Itens', color: 'var(--lilac)' },
  { id: 'laticinios', label: 'Laticínios', color: 'var(--butter)' },
  { id: 'quitandas', label: 'Quitandas', color: 'var(--biscuit)' },
  { id: 'horti', label: 'Hortifrúti', color: 'var(--sage)' },
];

export const formatBRL = (value) =>
  value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

/** Busca sem diferenciar maiúsculas nem acentos ("la" encontra "lã"). */
export const normalize = (s) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
