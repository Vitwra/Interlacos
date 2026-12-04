// Dados de exemplo. Quando o backend existir, troque por uma chamada à API
// (ex.: fetch('/api/produtos')) mantendo o mesmo formato.

export const CATEGORIES = [
  { id: 'todos', label: 'Todos' },
  { id: 'bolsas', label: 'Bolsas', color: 'var(--sky)' },
  { id: 'roupas', label: 'Roupas', color: 'var(--peach)' },
  { id: 'itens', label: 'Itens', color: 'var(--lilac)' },
  { id: 'laticinios', label: 'Laticínios', color: 'var(--butter)' },
  { id: 'quitandas', label: 'Quitandas', color: 'var(--biscuit)' },
  { id: 'horti', label: 'Hortifrúti', color: 'var(--sage)' },
];

const CRAFT = ['bolsas', 'roupas', 'itens'];

const RAW = [
  { id: 'b1', category: 'bolsas', kind: 'bag', name: 'Bolsa Bunny', desc: 'Cores: Natural e Azul Marinho', maker: 'Ateliê Interlaços', price: 100, bg: '#CFE3EE' },
  { id: 'b2', category: 'bolsas', kind: 'bag', name: 'Bolsa Tulipa', desc: 'Crochê em fio de algodão', maker: 'Ateliê da Neide', price: 120, bg: '#F6CCD8' },
  { id: 'b3', category: 'bolsas', kind: 'bag', name: 'Necessaire Nuvem', desc: 'Pequena, com zíper', maker: 'Ateliê da Neide', price: 45, bg: '#DCCBF0' },
  { id: 'r1', category: 'roupas', kind: 'scarf', name: 'Cachecol Aconchego', desc: 'Lã macia, 1,6 m', maker: 'Zenilda Ferreira', price: 85, bg: '#F8D5C2' },
  { id: 'r2', category: 'roupas', kind: 'scarf', name: 'Gola de tricô', desc: 'Tamanho único', maker: 'Marlei Pereira', price: 60, bg: '#CFE0CC' },
  { id: 'i1', category: 'itens', kind: 'yarn', name: 'Novelo de lã de alpaca', desc: '100 g, cor natural', maker: 'Fios da Serra', price: 32, bg: '#EFE6F8' },
  { id: 'i2', category: 'itens', kind: 'yarn', name: 'Kit receita do colete', desc: '3 novelos + receita', maker: 'Zenilda Ferreira', price: 150, bg: '#F7E7B0' },
  { id: 'l1', category: 'laticinios', kind: 'cheese', name: 'Queijo minas curado', desc: 'Peça de 500 g', maker: 'Sítio Boa Vista', price: 38, bg: '#F7E7B0', perishable: true },
  { id: 'l2', category: 'laticinios', kind: 'jar', name: 'Doce de leite cremoso', desc: 'Pote de 400 g', maker: 'Sítio Boa Vista', price: 22, bg: '#F3D9B1' },
  { id: 'q1', category: 'quitandas', kind: 'cookie', name: 'Biscoito de nata', desc: 'Pacote de 300 g', maker: 'Quitandas da Lúcia', price: 14, bg: '#F3D9B1' },
  { id: 'q2', category: 'quitandas', kind: 'ring', name: 'Rosquinha de polvilho', desc: 'Pacote de 250 g', maker: 'Quitandas da Lúcia', price: 12, bg: '#FBE6EC' },
  { id: 'h1', category: 'horti', kind: 'berry', name: 'Morangos da estação', desc: 'Bandeja de 250 g', maker: 'Horta do Zé', price: 12, bg: '#F6CCD8', perishable: true },
  { id: 'h2', category: 'horti', kind: 'carrot', name: 'Cesta de verduras', desc: 'Cenoura, alface e couve', maker: 'Horta do Zé', price: 35, bg: '#CFE0CC', perishable: true },
];

export const PRODUCTS = RAW.map((p) => ({
  ...p,
  tag: CRAFT.includes(p.category) ? 'Feito à mão' : 'Da roça',
}));

export const getProduct = (id) => PRODUCTS.find((p) => p.id === id);

export const formatBRL = (value) =>
  value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

/** Observação exibida no carrinho, por produtora. */
export const MAKER_NOTES = {
  'Ateliê Interlaços': 'Feita sob encomenda · envio em 5 dias',
  'Ateliê da Neide': 'Feita sob encomenda · envio em 5 dias',
  'Sítio Boa Vista': 'Da roça para a sua mesa',
  'Quitandas da Lúcia': 'Assado na véspera',
  'Horta do Zé': 'Colhido no dia da entrega',
  'Fios da Serra': 'Pronta entrega',
  'Zenilda Ferreira': 'Feito à mão · envio em 7 dias',
  'Marlei Pereira': 'Feito à mão · envio em 7 dias',
};
