// Dados iniciais. Copiados para data/db.json na primeira vez que o servidor sobe.

export const CATEGORIES = [
  { id: 'bolsas', label: 'Bolsas', craft: true },
  { id: 'roupas', label: 'Roupas', craft: true },
  { id: 'itens', label: 'Itens', craft: true },
  { id: 'laticinios', label: 'Laticínios', craft: false },
  { id: 'quitandas', label: 'Quitandas', craft: false },
  { id: 'horti', label: 'Hortifrúti', craft: false },
];

// Como cada produtora entrega. Os endereços são de exemplo.
// pontos: locais fixos da produtora (tipo: casa · outro). Feiras e eventos ficam em FAIRS.
export const MAKERS = [
  { name: 'Ateliê Interlaços', nota: 'Feita sob encomenda · envio em 5 dias', fazEntrega: true, taxaEntrega: 10, areaEntrega: 'João Monlevade', pontos: [] },
  { name: 'Ateliê da Neide', nota: 'Feita sob encomenda · envio em 5 dias', fazEntrega: false, taxaEntrega: 0, areaEntrega: '',
    pontos: [{ id: 'pt-casa', tipo: 'casa', nome: 'Casa da Neide', endereco: 'Rua dos Ipês, 45 · Carneirinhos', quando: 'Seg. a sex., 14h às 18h (combinar antes)' }] },
  { name: 'Sítio Boa Vista', nota: 'Da roça para a sua mesa', fazEntrega: true, taxaEntrega: 8, areaEntrega: 'João Monlevade e Bela Vista de Minas',
    pontos: [{ id: 'pt-casa', tipo: 'casa', nome: 'No sítio', endereco: 'Estrada da Boa Vista, km 3', quando: 'Todos os dias, 8h às 17h' }] },
  { name: 'Quitandas da Lúcia', nota: 'Assado na véspera', fazEntrega: true, taxaEntrega: 5, areaEntrega: 'Centro de João Monlevade',
    pontos: [{ id: 'pt-outro', tipo: 'outro', nome: 'Padaria do Bairro (parceira)', endereco: 'Av. Getúlio Vargas, 300 · Centro', quando: 'Seg. a sáb., 7h às 18h' }] },
  { name: 'Horta do Zé', nota: 'Colhido no dia da entrega', fazEntrega: false, taxaEntrega: 0, areaEntrega: '',
    pontos: [{ id: 'pt-casa', tipo: 'casa', nome: 'Na horta', endereco: 'Rua do Córrego, 12 · Vila Tanque', quando: 'Ter. a sáb., 7h às 10h' }] },
  { name: 'Fios da Serra', nota: 'Pronta entrega', fazEntrega: true, taxaEntrega: 12, areaEntrega: 'Região do Médio Piracicaba', pontos: [] },
  { name: 'Zenilda Ferreira', nota: 'Feito à mão · envio em 7 dias', fazEntrega: false, taxaEntrega: 0, areaEntrega: '',
    pontos: [{ id: 'pt-casa', tipo: 'casa', nome: 'Casa da Zenilda', endereco: 'Rua Itabira, 88 · Baú', quando: 'Combinar pelo telefone' }] },
  { name: 'Marlei Pereira', nota: 'Feito à mão · envio em 7 dias', fazEntrega: false, taxaEntrega: 0, areaEntrega: '',
    pontos: [{ id: 'pt-outro', tipo: 'outro', nome: 'Armarinho Linha & Cia', endereco: 'Rua Santa Cruz, 21 · Centro', quando: 'Seg. a sex., 9h às 17h' }] },
];

/** Data local no formato AAAA-MM-DD. */
export const isoDate = (d) => d.toLocaleDateString('sv-SE');

/**
 * Feiras e eventos de exemplo, em datas a partir de hoje (geradas quando o banco é criado).
 * tipo: feira · evento · encontro
 */
export function seedFairs(today = new Date()) {
  const nextSaturday = new Date(today);
  nextSaturday.setDate(today.getDate() + ((6 - today.getDay() + 7) % 7 || 7));
  const plus = (base, days) => { const d = new Date(base); d.setDate(base.getDate() + days); return isoDate(d); };
  const produtor = ['Sítio Boa Vista', 'Quitandas da Lúcia', 'Horta do Zé'];
  const croche = ['Ateliê Interlaços', 'Ateliê da Neide', 'Zenilda Ferreira', 'Marlei Pereira'];
  const fairs = [];
  for (let w = 0; w < 4; w += 1) {
    fairs.push({ id: `fe-produtor-${w}`, nome: 'Feira do Produtor', tipo: 'feira', endereco: 'Praça do Mercado · Centro',
      data: plus(nextSaturday, w * 7), inicio: '07:00', fim: '12:00', descricao: 'Queijos, quitandas e verduras direto de quem produz.', produtoras: [...produtor] });
    fairs.push({ id: `fe-croche-${w}`, nome: 'Encontro semanal de crochê', tipo: 'encontro', endereco: 'Centro Comunitário, Rua das Acácias, 100 · Centro',
      data: plus(nextSaturday, w * 7), inicio: '09:00', fim: '11:00', descricao: 'Troca de saberes e retirada de encomendas.', produtoras: [...croche] });
  }
  fairs.push({ id: 'fe-natal', nome: 'Feira de Natal da Economia Solidária', tipo: 'evento', endereco: 'Praça Sete · Centro',
    data: plus(nextSaturday, 15), inicio: '15:00', fim: '21:00', descricao: 'Presentes feitos à mão, doces e música ao vivo.',
    produtoras: ['Ateliê Interlaços', 'Fios da Serra', 'Quitandas da Lúcia', 'Sítio Boa Vista'] });
  return fairs.map((f) => ({ ...f, criadaPor: { tipo: 'admin', nome: 'Interlaços' } }));
}

export const PRODUCTS = [
  { id: 'b1', category: 'bolsas', kind: 'bag', name: 'Bolsa Bunny', desc: 'Cores: Natural e Azul Marinho', maker: 'Ateliê Interlaços', price: 100, bg: '#CFE3EE', stock: 5 },
  { id: 'b2', category: 'bolsas', kind: 'bag', name: 'Bolsa Tulipa', desc: 'Crochê em fio de algodão', maker: 'Ateliê da Neide', price: 120, bg: '#F6CCD8', stock: 3 },
  { id: 'b3', category: 'bolsas', kind: 'bag', name: 'Necessaire Nuvem', desc: 'Pequena, com zíper', maker: 'Ateliê da Neide', price: 45, bg: '#DCCBF0', stock: 8 },
  { id: 'r1', category: 'roupas', kind: 'scarf', name: 'Cachecol Aconchego', desc: 'Lã macia, 1,6 m', maker: 'Zenilda Ferreira', price: 85, bg: '#F8D5C2', stock: 4 },
  { id: 'r2', category: 'roupas', kind: 'scarf', name: 'Gola de tricô', desc: 'Tamanho único', maker: 'Marlei Pereira', price: 60, bg: '#CFE0CC', stock: 6 },
  { id: 'i1', category: 'itens', kind: 'yarn', name: 'Novelo de lã de alpaca', desc: '100 g, cor natural', maker: 'Fios da Serra', price: 32, bg: '#EFE6F8', stock: 40 },
  { id: 'i2', category: 'itens', kind: 'yarn', name: 'Kit receita do colete', desc: '3 novelos + receita', maker: 'Zenilda Ferreira', price: 150, bg: '#F7E7B0', stock: 5 },
  { id: 'l1', category: 'laticinios', kind: 'cheese', name: 'Queijo minas curado', desc: 'Peça de 500 g', maker: 'Sítio Boa Vista', price: 38, bg: '#F7E7B0', perishable: true, stock: 20 },
  { id: 'l2', category: 'laticinios', kind: 'jar', name: 'Doce de leite cremoso', desc: 'Pote de 400 g', maker: 'Sítio Boa Vista', price: 22, bg: '#F3D9B1', stock: 25 },
  { id: 'q1', category: 'quitandas', kind: 'cookie', name: 'Biscoito de nata', desc: 'Pacote de 300 g', maker: 'Quitandas da Lúcia', price: 14, bg: '#F3D9B1', stock: 30 },
  { id: 'q2', category: 'quitandas', kind: 'ring', name: 'Rosquinha de polvilho', desc: 'Pacote de 250 g', maker: 'Quitandas da Lúcia', price: 12, bg: '#FBE6EC', stock: 30 },
  { id: 'h1', category: 'horti', kind: 'berry', name: 'Morangos da estação', desc: 'Bandeja de 250 g', maker: 'Horta do Zé', price: 12, bg: '#F6CCD8', perishable: true, stock: 15 },
  { id: 'h2', category: 'horti', kind: 'carrot', name: 'Cesta de verduras', desc: 'Cenoura, alface e couve', maker: 'Horta do Zé', price: 35, bg: '#CFE0CC', perishable: true, stock: 10 },
];

/** Desenhos e cores de fundo que uma produtora pode escolher para o produto. */
export const PRODUCT_KINDS = ['bag', 'scarf', 'yarn', 'cheese', 'jar', 'cookie', 'ring', 'berry', 'carrot'];
export const PRODUCT_COLORS = ['#CFE3EE', '#F6CCD8', '#DCCBF0', '#F8D5C2', '#CFE0CC', '#EFE6F8', '#F7E7B0', '#F3D9B1', '#FBE6EC'];


/** Tópicos de exemplo do fórum (autores sem conta, só com nome). */
export function seedTopics(now = new Date()) {
  const ago = (days) => new Date(now.getTime() - days * 86400000).toISOString();
  return [
    {
      id: 'tp-encontro', titulo: 'Encontro semanal para trocar saberes sobre crochê', categoria: 'receitas', produtora: null,
      corpo: 'Moradores de João Monlevade: estamos organizando um encontro semanal no Centro Comunitário para trocar saberes sobre crochê. Quem quiser participar, é só aparecer aos sábados, das 9h às 11h. Traga sua agulha!',
      autorId: null, autorNome: 'Marlei Pereira', autorPapel: 'produtora', createdAt: ago(6), removido: false,
      comentarios: [
        { id: 'cm-1', autorId: null, autorNome: 'Marina S.', autorPapel: 'cliente', corpo: 'Que ideia boa! Sou iniciante, posso ir também?', createdAt: ago(5), removido: false },
        { id: 'cm-2', autorId: null, autorNome: 'Marlei Pereira', autorPapel: 'produtora', corpo: 'Pode sim, Marina! A gente ensina os pontos básicos.', createdAt: ago(5), removido: false },
      ],
    },
    {
      id: 'tp-colete', titulo: 'Receita de colete com lã de alpaca', categoria: 'receitas', produtora: 'Zenilda Ferreira',
      corpo: 'Tenho uma receita de colete com linha de lã de alpaca. Vai precisar de 3 novelos, agulha 4 mm e paciência! Comece com uma corrente de 80 pontos e siga em ponto alto até 40 cm.',
      autorId: null, autorNome: 'Zenilda Ferreira', autorPapel: 'produtora', createdAt: ago(3), removido: false,
      comentarios: [
        { id: 'cm-3', autorId: null, autorNome: 'Marina S.', autorPapel: 'cliente', corpo: 'Adorei a receita e já comecei a produzir o meu para o inverno!', createdAt: ago(2), removido: false },
      ],
    },
    {
      id: 'tp-queijo', titulo: 'Como conservar o queijo minas depois de comprar?', categoria: 'duvidas', produtora: 'Sítio Boa Vista',
      corpo: 'Comprei o queijo curado na feira. Guardo na geladeira embrulhado em quê? Papel-manteiga ou pote fechado?',
      autorId: null, autorNome: 'Carla M.', autorPapel: 'cliente', createdAt: ago(1), removido: false,
      comentarios: [
        { id: 'cm-4', autorId: null, autorNome: 'Sítio Boa Vista', autorPapel: 'produtora', corpo: 'Papel-manteiga e depois um pote com a tampa entreaberta, na parte menos fria da geladeira. Assim ele respira e não resseca.', createdAt: ago(1), removido: false },
      ],
    },
  ];
}
