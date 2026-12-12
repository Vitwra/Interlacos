import { describe, it, expect } from 'vitest';
import { filterProducts, paginate, makerSummaries, PAGE_SIZE } from '../src/data/catalog';

const p = (id, extra) => ({ id, name: id, desc: '', maker: 'Sítio Boa Vista', category: 'laticinios', stock: 5, ...extra });

const PRODUCTS = [
  p('Queijo minas', { desc: 'curado 20 dias' }),
  p('Bolsa de crochê', { maker: 'Marlei Pereira', category: 'bolsas', stock: 0 }),
  p('Doce de leite', { maker: 'Quitandas da Lúcia', category: 'quitandas' }),
  p('Requeijão', {}),
  p('Gola de lã', { maker: 'Marlei Pereira', category: 'roupas' }),
];

const FAIR = { id: 'f1', nome: 'Feira do Produtor', produtoras: ['Sítio Boa Vista', 'Marlei Pereira'] };
const names = (list) => list.map((x) => x.id);

describe('filterProducts', () => {
  it('sem filtros devolve tudo, com os esgotados no fim', () => {
    expect(names(filterProducts(PRODUCTS))).toEqual(['Queijo minas', 'Doce de leite', 'Requeijão', 'Gola de lã', 'Bolsa de crochê']);
  });

  it('busca sem diferenciar acento nem maiúscula, também na descrição e na produtora', () => {
    expect(names(filterProducts(PRODUCTS, { query: 'LA' }))).toContain('Gola de lã');
    expect(names(filterProducts(PRODUCTS, { query: 'curado' }))).toEqual(['Queijo minas']);
    expect(names(filterProducts(PRODUCTS, { query: 'lucia' }))).toEqual(['Doce de leite']);
  });

  it('filtra por categoria e por produtora', () => {
    expect(names(filterProducts(PRODUCTS, { category: 'laticinios' }))).toEqual(['Queijo minas', 'Requeijão']);
    expect(names(filterProducts(PRODUCTS, { maker: 'Marlei Pereira' }))).toEqual(['Gola de lã', 'Bolsa de crochê']);
  });

  it('filtra por feira: só produtos de quem vai a ela (RF11)', () => {
    const list = filterProducts(PRODUCTS, { fair: FAIR });
    expect(list.every((x) => FAIR.produtoras.includes(x.maker))).toBe(true);
    expect(names(list)).not.toContain('Doce de leite');
  });

  it('combina os filtros', () => {
    expect(names(filterProducts(PRODUCTS, { fair: FAIR, category: 'roupas', query: 'gola' }))).toEqual(['Gola de lã']);
    expect(filterProducts(PRODUCTS, { fair: FAIR, category: 'quitandas' })).toEqual([]);
  });

  it('não altera a lista original', () => {
    const before = names(PRODUCTS);
    filterProducts(PRODUCTS, { query: 'queijo' });
    expect(names(PRODUCTS)).toEqual(before);
  });
});

describe('paginate (RF10)', () => {
  const many = Array.from({ length: 30 }, (_, i) => i);

  it('mostra uma página por vez e diz quantos faltam', () => {
    expect(paginate(many, 1)).toEqual({ visible: many.slice(0, PAGE_SIZE), remaining: 30 - PAGE_SIZE });
    expect(paginate(many, 2).visible).toHaveLength(PAGE_SIZE * 2);
  });

  it('na última página não falta nada', () => {
    expect(paginate(many, 3)).toEqual({ visible: many, remaining: 0 });
    expect(paginate(many, 10).remaining).toBe(0);
  });

  it('lista curta cabe na primeira página; página inválida conta como a primeira', () => {
    expect(paginate([1, 2], 1)).toEqual({ visible: [1, 2], remaining: 0 });
    expect(paginate(many, 0).visible).toHaveLength(PAGE_SIZE);
  });
});

describe('makerSummaries (RF06)', () => {
  const makers = [{ name: 'Zélia' }, { name: 'Marlei Pereira' }, { name: 'Sítio Boa Vista' }];

  it('conta produtos, disponíveis e categorias de cada produtora', () => {
    const marlei = makerSummaries(makers, PRODUCTS).find((m) => m.name === 'Marlei Pereira');
    expect(marlei).toMatchObject({ produtos: 2, disponiveis: 1 });
    expect(marlei.categorias.sort()).toEqual(['bolsas', 'roupas']);
  });

  it('quem tem produtos vem primeiro, depois ordem alfabética', () => {
    expect(makerSummaries(makers, PRODUCTS).map((m) => m.name)).toEqual(['Marlei Pereira', 'Sítio Boa Vista', 'Zélia']);
  });

  it('junta as feiras de cada produtora', () => {
    const list = makerSummaries(makers, PRODUCTS, [FAIR]);
    expect(list.find((m) => m.name === 'Sítio Boa Vista').feiras).toEqual([FAIR]);
    expect(list.find((m) => m.name === 'Zélia').feiras).toEqual([]);
  });
});
