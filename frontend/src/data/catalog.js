// Regras do catálogo sem React, para poder testar: filtros (RF11), paginação (RF10) e lista de produtoras (RF06).
import { normalize } from './products';

/** Quantos produtos aparecem por vez; "Mostrar mais" traz o próximo lote. */
export const PAGE_SIZE = 12;

/**
 * Filtra o catálogo. Todos os critérios são opcionais e se combinam:
 * busca por texto (nome, descrição e produtora, sem acento), categoria, produtora e feira
 * (só produtos de quem vai àquela feira). Esgotados vão para o fim, sem mudar a ordem dos outros.
 */
export function filterProducts(products, { query = '', category = 'todos', maker = null, fair = null } = {}) {
  const q = normalize(query.trim());
  const atFair = fair ? new Set(fair.produtoras) : null;
  return products
    .filter((p) =>
      (category === 'todos' || p.category === category) &&
      (!maker || p.maker === maker) &&
      (!atFair || atFair.has(p.maker)) &&
      (!q || normalize(`${p.name} ${p.desc} ${p.maker}`).includes(q)))
    .sort((a, b) => (a.stock === 0) - (b.stock === 0));
}

/** Primeira página e as seguintes já carregadas: devolve os itens visíveis e quantos faltam. */
export function paginate(list, pages, size = PAGE_SIZE) {
  const visible = list.slice(0, Math.max(1, pages) * size);
  return { visible, remaining: list.length - visible.length };
}

/**
 * Produtoras para a página pública (RF06): quantos produtos à venda cada uma tem, as categorias,
 * e as próximas feiras. Quem tem produtos aparece primeiro; depois, ordem alfabética.
 */
export function makerSummaries(makers, products, fairs = []) {
  return makers
    .map((m) => {
      const own = products.filter((p) => p.maker === m.name);
      return {
        ...m,
        produtos: own.length,
        disponiveis: own.filter((p) => p.stock > 0).length,
        categorias: [...new Set(own.map((p) => p.category))],
        feiras: fairs.filter((f) => f.produtoras.includes(m.name)),
      };
    })
    .sort((a, b) => (b.produtos > 0) - (a.produtos > 0) || a.name.localeCompare(b.name, 'pt-BR'));
}
