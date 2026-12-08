// Dados de demonstração para a apresentação: ~5 semanas de uso da Interlaços.
//
//   npm run demo        (com o servidor DESLIGADO)
//
// Tudo é criado pela própria API, passando pelas mesmas regras do site (estoque, cupons,
// andamento etapa por etapa, avaliação só depois da entrega, quem vê cada chamado...).
// Depois as datas são espalhadas pelas últimas semanas e os pedidos entregues em feira
// passam a apontar para as feiras que já aconteceram.
// O banco anterior é guardado em data/db.antes-da-demo.json (só na primeira vez). Senha de todas as contas: interlacos123
import { copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createApp } from '../src/app.js';
import { isoDate } from '../src/data/seed.js';

const SENHA = 'interlacos123';
const DB_FILE = resolve(process.env.DB_FILE || 'data/db.json');
const BUILD = mkdtempSync(join(tmpdir(), 'interlacos-demo-'));
const BUILD_DB = join(BUILD, 'db.json');

const parseProdutoras = (v = '') => Object.fromEntries(v.split(';').map((p) => p.trim()).filter(Boolean)
  .map((p) => [p.slice(0, p.indexOf(':')), p.slice(p.indexOf(':') + 1)]));
const envMakers = parseProdutoras(process.env.PRODUTORAS || 'boavista@exemplo.test:Sítio Boa Vista;horta@exemplo.test:Horta do Zé');
const ADMIN = (process.env.ADMINS || 'admin@exemplo.test').split(',')[0].trim();

const server = createApp({ dbFile: BUILD_DB, produtoras: envMakers, admins: [ADMIN], uploadsDir: join(BUILD, 'uploads'), signupsPerHour: 1000 }).listen(0);
await new Promise((r) => server.once('listening', r));
const BASE = `http://localhost:${server.address().port}/api`;

async function api(path, { method = 'GET', body, token } = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: { 'x-auth-mode': 'bearer', ...(body ? { 'content-type': 'application/json' } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) throw new Error(`${method} ${path} → ${res.status}: ${data?.erro}`);
  return data;
}
const enc = encodeURIComponent;

// ---------------------------------------------------------------- pessoas
const tokens = {};
const meta = { users: {}, orders: {}, tickets: {}, topics: {} }; // datas para o ajuste final

async function conta(nome, email, dias) {
  const r = await api('/auth/cadastro', { method: 'POST', body: { nome, email, senha: SENHA, aceite: true } });
  tokens[email] = r.token;
  meta.users[email] = dias;
  return r.token;
}

await conta('Equipe Interlaços', ADMIN, 60);
const adm = tokens[ADMIN];

// produtoras: as do .env e as que a administração libera pelo site
const PRODUTORAS = [
  { email: 'boavista@exemplo.test', maker: 'Sítio Boa Vista', nome: 'Rosa Almeida', tel: '(31) 98811-2040' },
  { email: 'horta@exemplo.test', maker: 'Horta do Zé', nome: 'José Carlos Batista', tel: '(31) 99702-3318' },
  { email: 'atelie@exemplo.test', maker: 'Ateliê Interlaços', nome: 'Clara Mendes', tel: '(31) 98455-0101' },
  { email: 'neide@exemplo.test', maker: 'Ateliê da Neide', nome: 'Neide Oliveira', tel: '(31) 99134-7788' },
  { email: 'lucia@exemplo.test', maker: 'Quitandas da Lúcia', nome: 'Lúcia Fernandes', tel: '(31) 98620-4512' },
  { email: 'zenilda@exemplo.test', maker: 'Zenilda Ferreira', nome: 'Zenilda Ferreira', tel: '(31) 99877-1203' },
  { email: 'marlei@exemplo.test', maker: 'Marlei Pereira', nome: 'Marlei Pereira', tel: '(31) 98301-6644' },
  { email: 'fios@exemplo.test', maker: 'Fios da Serra', nome: 'Teresa Campos', tel: '(31) 99550-9087' },
];
const tk = {}; // token por nome de produtora
for (const p of PRODUTORAS) {
  const convite = envMakers[p.email] ? null : await api('/admin/produtoras', { method: 'POST', token: adm, body: { email: p.email, maker: p.maker } });
  tk[p.maker] = await conta(p.nome, p.email, 55);
  // a produtora ativa o acesso com o código que recebeu da equipe
  if (convite) await api('/conta/produtora', { method: 'POST', token: tk[p.maker], body: { codigo: convite.codigo } });
  await api('/auth/eu', { method: 'PATCH', token: tk[p.maker], body: { telefone: p.tel } });
}

const CLIENTES = [
  ['Mariana Souza', 'mariana', '(31) 99812-3344', { rua: 'Rua Sete de Setembro, 210', bairro: 'Carneirinhos', cidade: 'João Monlevade' }],
  ['Carlos Henrique Lima', 'carlos', '(31) 98744-1020', { rua: 'Av. Wilson Alvarenga, 1500', bairro: 'Centro', cidade: 'João Monlevade' }],
  ['Beatriz Andrade', 'beatriz', '(31) 99231-5566', { rua: 'Rua Padre Pinto, 45', bairro: 'Centro', cidade: 'Bela Vista de Minas', cep: '35938000' }],
  ['Joana Ribeiro', 'joana', '(31) 98102-7781', { rua: 'Rua Itabira, 300', bairro: 'Baú', cidade: 'João Monlevade' }],
  ['Paulo Roberto Dias', 'paulo', '(31) 99655-0909', { rua: 'Rua do Córrego, 80', bairro: 'Vila Tanque', cidade: 'João Monlevade' }],
  ['Luana Martins', 'luana', '(31) 98877-4321', { rua: 'Rua Ouro Preto, 12', bairro: 'Cruzeiro Celeste', cidade: 'João Monlevade' }],
  ['Antônio Pereira', 'antonio', '(31) 3851-2233', { rua: 'Rua Getúlio Vargas, 77', bairro: 'Centro', cidade: 'João Monlevade' }],
  ['Fernanda Costa', 'fernanda', '(31) 99400-1188', { rua: 'Rua Dom Pedro II, 150', bairro: 'Centro', cidade: 'Rio Piracicaba', cep: '35940000' }],
  ['Rafael Gomes', 'rafael', '(31) 98500-6612', { rua: 'Rua Belo Horizonte, 990', bairro: 'República', cidade: 'João Monlevade' }],
  ['Helena Duarte', 'helena', '(31) 99123-8890', { rua: 'Rua das Flores, 33', bairro: 'Laranjeiras', cidade: 'João Monlevade' }],
  ['Aparecida Moreira', 'cida', '(31) 98234-5170', { rua: 'Rua São José, 18', bairro: 'Areia Preta', cidade: 'João Monlevade' }],
];
const c = {}; // token por apelido
let dia = 50;
for (const [nome, apelido, tel, end] of CLIENTES) {
  c[apelido] = await conta(nome, `${apelido}@exemplo.test`, dia);
  dia -= 2;
  await api('/auth/eu', { method: 'PATCH', token: c[apelido], body: { telefone: tel } });
  await api('/enderecos', { method: 'POST', token: c[apelido], body: { apelido: 'Casa', uf: 'MG', cep: '35930000', principal: true, ...end } });
}
const enderecoDe = async (apelido) => (await api('/enderecos', { token: c[apelido] }))[0].id;

// favoritos
const FAVS = { mariana: ['l1', 'q1', 'b2'], helena: ['r2', 'r1'], luana: ['b2', 'b1'], antonio: ['h2'], joana: ['i1', 'i2'] };
for (const [k, ids] of Object.entries(FAVS)) for (const id of ids) await api(`/favoritos/${id}`, { method: 'PUT', token: c[k] });

// cupons da administração
await api('/admin/cupons', { method: 'POST', token: adm, body: { codigo: 'FEIRA10', tipo: 'percentual', valor: 10, minimo: 50 } });
await api('/admin/cupons', { method: 'POST', token: adm, body: { codigo: 'BEMVINDO', tipo: 'valor', valor: 5, minimo: 30 } });
await api('/admin/cupons', { method: 'POST', token: adm, body: { codigo: 'NATAL15', tipo: 'percentual', valor: 15, minimo: 80 } });

// ---------------------------------------------------------------- pedidos
const perfis = Object.fromEntries((await api('/produtoras')).map((m) => [m.name, m]));
// próxima feira de cada série que ainda aceita pedidos (24 h de antecedência)
const agenda = await api('/feiras');
const proxima = (serie) => agenda.find((f) => f.id.startsWith(serie) && f.aceitaPedidos).id;
const FEIRA_PRODUTOR = proxima('fe-produtor-');
const FEIRA_CROCHE = proxima('fe-croche-');
const FEIRA = { 'Sítio Boa Vista': FEIRA_PRODUTOR, 'Quitandas da Lúcia': FEIRA_PRODUTOR, 'Horta do Zé': FEIRA_PRODUTOR,
  'Ateliê Interlaços': FEIRA_CROCHE, 'Ateliê da Neide': FEIRA_CROCHE, 'Zenilda Ferreira': FEIRA_CROCHE, 'Marlei Pereira': FEIRA_CROCHE };

// perfil público de cada produtora (RF05): história e WhatsApp, mostrado só por quem consentiu
const HISTORIAS = {
  'Sítio Boa Vista': ['Somos a família Almeida. Fazemos queijo minas e doce de leite com o leite das nossas vacas desde 1990, no sítio da Estrada da Boa Vista.', '31988112040', true],
  'Horta do Zé': ['Planto verdura sem veneno no quintal da Vila Tanque há 15 anos. Colho no dia da entrega para chegar fresquinha.', '31997023318', true],
  'Ateliê Interlaços': ['O ateliê que deu origem à Interlaços: bolsas e peças de crochê feitas à mão, com fio de algodão.', '', false],
  'Ateliê da Neide': ['Aprendi crochê com minha avó. Hoje faço bolsas e necessaires sob encomenda, cada uma com um detalhe diferente.', '31991347788', true],
  'Quitandas da Lúcia': ['Biscoitos e rosquinhas assados na véspera, com as receitas da minha avó de Itabira.', '31986204512', true],
  'Zenilda Ferreira': ['Tricô e crochê há 30 anos. Vendo peças prontas e kits com receita para quem quer aprender.', '31998771203', false],
  'Marlei Pereira': ['Faço golas e cachecóis de tricô e dou oficinas gratuitas no Centro Comunitário aos sábados.', '31983016644', true],
  'Fios da Serra': ['Fios naturais da Serra do Espinhaço: lã de alpaca e algodão. Desconto para quem vende na Interlaços.', '31995509087', true],
};
for (const [maker, [bio, whatsapp, exibirWhatsapp]] of Object.entries(HISTORIAS)) {
  const { avaliacao, ...perfil } = perfis[maker];
  await api('/produtora/perfil', { method: 'PUT', token: tk[maker], body: { ...perfil, bio, whatsapp, exibirWhatsapp } });
}

const choice = (maker, t) => {
  if (t === 'E') return { tipo: 'entrega' };
  if (t === 'L') return { tipo: 'retirada', pontoId: perfis[maker].pontos[0].id };
  return { tipo: 'feira', feiraId: FEIRA[maker] };
};
const review = (nota, recomenda, conselho = '', a = {}) => ({
  nota, recomenda, conselho, aspectos: { produto: a.p ?? nota, descricao: a.d ?? nota, atendimento: a.a ?? nota, recebimento: a.r ?? nota },
});

/**
 * Faz um pedido e leva cada parte até o andamento final.
 * rec: { produtora: 'E' (entrega) | 'L' (local fixo) | 'F' (feira) }
 * fim: 4 para todas, ou { produtora: 0..4 }; 'cliente' = cliente cancela; { produtora: 'recusa' }
 */
async function pedido(dias, cliente, itens, rec, { cupom, fim = 4, pago = true, avaliacoes = {}, motivo } = {}) {
  const recebimento = Object.fromEntries(Object.entries(rec).map(([m, t]) => [m, choice(m, t)]));
  const precisaEndereco = Object.values(rec).includes('E');
  const o = await api('/pedidos', { method: 'POST', token: c[cliente], body: {
    itens: itens.map(([id, qtd]) => ({ id, qtd })), recebimento, cupom, enderecoId: precisaEndereco ? await enderecoDe(cliente) : undefined,
  } });
  meta.orders[o.code] = { dias };
  if (fim === 'cliente') {
    await api(`/pedidos/${enc(o.code)}/cancelar`, { method: 'POST', token: c[cliente], body: { motivo } });
    return o.code;
  }
  for (const maker of Object.keys(rec)) {
    const alvo = typeof fim === 'object' ? fim[maker] ?? 4 : fim;
    const url = `/produtora/pedidos/${enc(o.code)}`;
    if (alvo === 'recusa') {
      await api(url, { method: 'PATCH', token: tk[maker], body: { cancelar: true, motivo } });
      continue;
    }
    for (let st = 2; st <= alvo; st += 1) await api(url, { method: 'PATCH', token: tk[maker], body: { status: st } });
    if (alvo === 4 && pago) await api(url, { method: 'PATCH', token: tk[maker], body: { pago: true } });
  }
  for (const [maker, r] of Object.entries(avaliacoes)) {
    await api(`/pedidos/${enc(o.code)}/avaliacao`, { method: 'PUT', token: c[cliente], body: { produtora: maker, ...r } });
  }
  return o.code;
}

const SITIO = 'Sítio Boa Vista'; const HORTA = 'Horta do Zé'; const LUCIA = 'Quitandas da Lúcia'; const NEIDE = 'Ateliê da Neide';
const ATELIE = 'Ateliê Interlaços'; const ZENILDA = 'Zenilda Ferreira'; const MARLEI = 'Marlei Pereira'; const FIOS = 'Fios da Serra';

await pedido(34, 'mariana', [['l1', 2], ['q1', 2]], { [SITIO]: 'F', [LUCIA]: 'F' }, { avaliacoes: {
  [SITIO]: review(5, 10, 'Se puder, coloque um papelzinho dizendo há quantos dias o queijo foi curado.'),
  [LUCIA]: review(5, 9, 'O biscoito estava fresquinho!') } });
await pedido(33, 'carlos', [['b1', 1]], { [ATELIE]: 'E' }, { avaliacoes: { [ATELIE]: review(5, 10, 'Embalagem linda, minha filha amou a bolsa.') } });
await pedido(31, 'antonio', [['h2', 1], ['h1', 2]], { [HORTA]: 'L' }, { avaliacoes: {
  [HORTA]: review(4, 8, 'Os morangos vieram um pouco amassados no saquinho. Uma caixinha de papelão ajudaria.', { p: 4, r: 3 }) } });
await pedido(30, 'beatriz', [['l1', 1], ['l2', 2]], { [SITIO]: 'E' }, { avaliacoes: { [SITIO]: review(5, 10, 'Entrega no horário combinado. Obrigada, Rosa!') } });
const pedJoana = await pedido(28, 'joana', [['r1', 1], ['i1', 3]], { [ZENILDA]: 'L', [FIOS]: 'E' }, { avaliacoes: {
  [ZENILDA]: review(5, 10, 'Acabamento impecável.'),
  [FIOS]: review(4, 6, 'A entrega atrasou dois dias. Uma mensagem avisando teria ajudado.', { p: 5, r: 2, a: 4 }) } });
await pedido(27, 'paulo', [['q2', 3], ['q1', 1]], { [LUCIA]: 'L' }, { cupom: 'BEMVINDO', avaliacoes: { [LUCIA]: review(5, 9) } });
await pedido(26, 'luana', [['b2', 1]], { [NEIDE]: 'F' }, { avaliacoes: { [NEIDE]: review(5, 10, 'Amei a bolsa! Se tiver em verde-água, compro outra.') } });
await pedido(24, 'mariana', [['h2', 1], ['l1', 1], ['q1', 1]], { [HORTA]: 'F', [SITIO]: 'F', [LUCIA]: 'F' }, { cupom: 'FEIRA10', avaliacoes: {
  [HORTA]: review(5, 10), [SITIO]: review(5, 10),
  [LUCIA]: review(4, 8, 'Senti falta de uma etiqueta com os ingredientes (tenho alergia a amendoim).', { d: 3 }) } });
await pedido(23, 'fernanda', [['i1', 5], ['i2', 1]], { [FIOS]: 'E', [ZENILDA]: 'L' }, { avaliacoes: {
  [FIOS]: review(5, 10, 'Chegou no dia e ainda recebi mensagem avisando o horário. Nota 10!'),
  [ZENILDA]: review(5, 9, 'A receita impressa junto com o kit ajudou muito.') } });
await pedido(21, 'rafael', [['l2', 1]], { [SITIO]: 'F' }, { fim: 'cliente', motivo: 'Pedi por engano para o sábado errado.' });
const pedHelena = await pedido(20, 'helena', [['r2', 1]], { [MARLEI]: 'L' }, { avaliacoes: {
  [MARLEI]: review(3, 6, 'A cor ao vivo é bem mais escura que na foto. Uma foto com luz natural ajudaria.', { p: 4, d: 2, a: 5, r: 4 }) } });
await pedido(19, 'carlos', [['h1', 2], ['h2', 1]], { [HORTA]: 'F' }, { fim: { [HORTA]: 'recusa' },
  motivo: 'A chuva de granizo de quinta estragou os morangos e a couve. Desculpe! Volto a oferecer no próximo sábado.' });
await pedido(17, 'antonio', [['q1', 2], ['l1', 1]], { [LUCIA]: 'L', [SITIO]: 'L' }, { avaliacoes: {
  [LUCIA]: review(5, 10), [SITIO]: review(5, 9, 'Atendimento muito educado, como sempre.') } });
await pedido(16, 'beatriz', [['b3', 1], ['q2', 2], ['l2', 2], ['l1', 1]], { [NEIDE]: 'F', [LUCIA]: 'F', [SITIO]: 'E' }, { cupom: 'FEIRA10', avaliacoes: {
  [NEIDE]: review(5, 9), [LUCIA]: review(5, 10, 'Agora tem etiqueta com ingredientes, perfeito!'), [SITIO]: review(5, 10) } });
await pedido(14, 'luana', [['l1', 1], ['h2', 1]], { [SITIO]: 'F', [HORTA]: 'F' }, { avaliacoes: { [SITIO]: review(5, 10), [HORTA]: review(5, 10) } });
await pedido(12, 'paulo', [['i1', 2]], { [FIOS]: 'E' }, { avaliacoes: { [FIOS]: review(5, 9, 'Desta vez avisou o horário e chegou no prazo. Valeu!') } });
await pedido(10, 'joana', [['b1', 1], ['q1', 2]], { [ATELIE]: 'E', [LUCIA]: 'F' }, { cupom: 'FEIRA10', avaliacoes: {
  [ATELIE]: review(5, 10), [LUCIA]: review(5, 10) } });
await pedido(9, 'mariana', [['r2', 1], ['b2', 1]], { [MARLEI]: 'L', [NEIDE]: 'F' }, { avaliacoes: {
  [MARLEI]: review(5, 9, 'Agora a foto está igualzinha à peça!'), [NEIDE]: review(5, 10) } });
await pedido(7, 'helena', [['l1', 1], ['l2', 1], ['h1', 1]], { [SITIO]: 'E', [HORTA]: 'L' }, { avaliacoes: {
  [SITIO]: review(5, 10, 'Adorei o bilhetinho com a data da cura!'),
  [HORTA]: review(5, 10, 'Morangos doces e bem protegidos na caixinha de papelão.') } });

// pedidos em andamento (para mostrar a área da produtora funcionando)
const pedRafael = await pedido(4, 'rafael', [['b2', 1]], { [NEIDE]: 'F' }, { fim: 2, pago: false }); // a Bolsa Tulipa esgota no site
await pedido(3, 'carlos', [['l1', 2], ['q2', 2]], { [SITIO]: 'E', [LUCIA]: 'L' }, { fim: 3, pago: false });
await pedido(2, 'fernanda', [['i2', 1], ['r1', 1]], { [ZENILDA]: 'F' }, { fim: 1, pago: false });
await pedido(1, 'joana', [['h2', 1], ['h1', 2], ['q1', 1]], { [HORTA]: 'F', [LUCIA]: 'F' }, { fim: { [HORTA]: 2, [LUCIA]: 1 }, pago: false });
await pedido(0.3, 'antonio', [['b1', 1]], { [ATELIE]: 'E' }, { fim: 1, pago: false });

// vendas na feira do que sobrou da reserva do site (datas ajustadas no fim)
const vendas = [[HORTA, 'h2', 3], [HORTA, 'h1', 4], [SITIO, 'l1', 3], [LUCIA, 'q1', 5], [NEIDE, 'b3', 2]];
for (const [maker, id, qtd] of vendas) await api(`/produtora/produtos/${id}/venda-fora`, { method: 'POST', token: tk[maker], body: { qtd } });

// a Horta passa a entregar junto com a rota do Sítio (combinado no fórum)
await api('/produtora/perfil', { method: 'PUT', token: tk[HORTA], body: { ...(await api('/produtora/perfil', { token: tk[HORTA] })), fazEntrega: true, taxaEntrega: 4, areaEntrega: 'Centro e Carneirinhos (às quintas)' } });

// ---------------------------------------------------------------- atendimento
async function chamado(dias, autor, body, conversa, status) {
  const t = await api('/atendimentos', { method: 'POST', token: autor, body });
  for (const [quem, texto] of conversa) await api(`/atendimentos/${t.code}/mensagens`, { method: 'POST', token: quem, body: { texto } });
  if (status) await api(`/atendimentos/${t.code}`, { method: 'PATCH', token: status === 'resolvido-cliente' ? autor : adm, body: { status: status.replace('-cliente', '') } });
  meta.tickets[t.code] = { dias, status };
  return t.code;
}

await chamado(26, c.joana, { tipo: 'reclamacao', assunto: 'Novelos não chegaram no dia combinado', pedido: pedJoana, produtora: FIOS,
  mensagem: 'Meus novelos deveriam chegar na terça e até hoje, quinta, nada. Alguém pode me dar notícia?' }, [
  [tk[FIOS], 'Joana, peço desculpas! A moto da entrega quebrou na terça. Saio hoje às 16h e passo aí até as 18h, e vai um novelo a mais de cortesia.'],
  [c.joana, 'Chegou agora! Obrigada pelo novelo extra, que gentileza.'],
  [tk[FIOS], 'Daqui para frente vou mandar mensagem no dia da entrega com o horário. Obrigada pela paciência!'],
], 'resolvido-cliente');

await chamado(19, c.helena, { tipo: 'reclamacao', assunto: 'Cor da gola diferente da foto', pedido: pedHelena, produtora: MARLEI,
  mensagem: 'Comprei a gola de tricô e a cor ao vivo é bem mais escura do que aparece na foto. Dá para trocar por uma mais clara?' }, [
  [tk[MARLEI], 'Oi, Helena! Tem razão: tirei a foto à noite, com luz amarela. Tenho a mesma gola em bege claro e troco no Armarinho Linha & Cia, de segunda a sexta, das 9h às 17h. Já refiz a foto do site.'],
  [c.helena, 'Que ótimo! Passo lá na quinta. Obrigada pela atenção.'],
  [adm, 'Que bom que se acertaram! Vamos encerrar o chamado; se precisar, é só responder aqui.'],
], 'resolvido');

await chamado(15, c.antonio, { tipo: 'duvida', assunto: 'Posso retirar a encomenda da minha vizinha?',
  mensagem: 'Minha vizinha fez um pedido e não consegue ir à feira no sábado. Posso retirar por ela?' }, [
  [adm, 'Pode sim, seu Antônio! Basta dizer o número do pedido e o nome dela para a produtora na hora da retirada.'],
  [c.antonio, 'Obrigado, deu tudo certo!'],
], 'resolvido');

await chamado(8, c.luana, { tipo: 'sugestao', assunto: 'Aviso pelo WhatsApp quando o pedido ficar pronto',
  mensagem: 'Seria ótimo receber uma mensagem quando a produtora marcar que o pedido está pronto para retirada.' }, [
  [adm, 'Ótima sugestão, Luana! Avisos automáticos por e-mail e WhatsApp estão nos próximos passos do projeto. Por enquanto, o andamento aparece em Meus pedidos.'],
  [c.luana, 'Show! Enquanto isso acompanho por lá.'],
]);

await chamado(3, c.rafael, { tipo: 'duvida', assunto: 'A bolsa fica pronta para o encontro de sábado?', pedido: pedRafael, produtora: NEIDE,
  mensagem: 'Oi! Queria dar a bolsa de presente no domingo. Fica pronta para retirar no encontro de sábado?' }, [
  [tk[NEIDE], 'Fica sim, Rafael! Já estou terminando a alça. Levo para o Centro Comunitário às 9h.'],
  [c.rafael, 'Perfeito, até sábado!'],
]);

// uma nova produtora entra pela página de Ajuda
const ticketCida = await api('/atendimentos', { method: 'POST', token: c.cida, body: { tipo: 'duvida', assunto: 'Quero vender meus doces na Interlaços',
  mensagem: 'Sou a Aparecida, do bairro Areia Preta. Faço doce de abóbora, goiabada cascão e doce de leite em barra no fogão a lenha há 20 anos, mas só vendo para os vizinhos. Como faço para vender aqui?' } });
await api(`/atendimentos/${ticketCida.code}/mensagens`, { method: 'POST', token: adm, body: {
  texto: 'Que alegria, dona Cida! Liberamos seu acesso de produtora. Entregamos o código de ativação na Feira do Produtor: é só digitar em "Sou produtora" no seu perfil. Depois aparece a "Área da produtora", onde a senhora cadastra os doces, o local de retirada e marca as feiras.' } });
const conviteCida = await api('/admin/produtoras', { method: 'POST', token: adm, body: { email: 'cida@exemplo.test', maker: 'Doces da Cida' } });
await api('/conta/produtora', { method: 'POST', token: c.cida, body: { codigo: conviteCida.codigo } });
const CIDA = 'Doces da Cida';
await api('/produtora/perfil', { method: 'PUT', token: c.cida, body: { nota: 'Feito no fogão a lenha', fazEntrega: false,
  bio: 'Faço doces no fogão a lenha há 20 anos, com as frutas do meu quintal no Areia Preta. Agora vendo também pela Interlaços!', whatsapp: '31982345170', exibirWhatsapp: true, pontos: [
  { tipo: 'casa', nome: 'Casa da Cida', endereco: 'Rua São José, 18 · Areia Preta', quando: 'Seg. a sáb., 8h às 18h' }] } });
await api(`/feiras/${FEIRA_PRODUTOR}/participar`, { method: 'POST', token: c.cida, body: { vou: true } });
await api('/feiras/fe-natal/participar', { method: 'POST', token: c.cida, body: { vou: true } });
const doces = [
  { name: 'Doce de abóbora com coco', desc: 'Pote de 500 g', category: 'quitandas', price: 18, stock: 12, kind: 'jar', bg: '#F8D5C2' },
  { name: 'Goiabada cascão', desc: 'Barra de 600 g', category: 'quitandas', price: 20, stock: 10, kind: 'jar', bg: '#F6CCD8' },
  { name: 'Doce de leite em barra', desc: 'Caixinha com 12 pedaços', category: 'quitandas', price: 15, stock: 15, kind: 'cookie', bg: '#F3D9B1' },
];
const docesIds = [];
for (const d of doces) docesIds.push((await api('/produtora/produtos', { method: 'POST', token: c.cida, body: d })).id);
await api(`/atendimentos/${ticketCida.code}/mensagens`, { method: 'POST', token: c.cida, body: { texto: 'Consegui! Já cadastrei os três doces e vou na Feira do Produtor no sábado.' } });
await api(`/atendimentos/${ticketCida.code}/mensagens`, { method: 'POST', token: adm, body: { texto: 'Ficou lindo! Seja bem-vinda à Interlaços, dona Cida.' } });
await api(`/atendimentos/${ticketCida.code}`, { method: 'PATCH', token: adm, body: { status: 'resolvido' } });
meta.tickets[ticketCida.code] = { dias: 6, status: 'resolvido' };
tk[CIDA] = c.cida;
FEIRA[CIDA] = FEIRA_PRODUTOR;
// primeiro pedido da dona Cida, junto com o Sítio: um carrinho, duas produtoras
await pedido(0.2, 'mariana', [[docesIds[1], 1], [docesIds[0], 1], ['l2', 1]], { [CIDA]: 'F', [SITIO]: 'F' }, { fim: 1, pago: false });

// ---------------------------------------------------------------- fórum
async function topico(dias, autor, body, comentarios = []) {
  const t = await api('/forum/topicos', { method: 'POST', token: autor, body });
  for (const [quem, corpo] of comentarios) await api(`/forum/topicos/${t.id}/comentarios`, { method: 'POST', token: quem, body: { corpo } });
  meta.topics[t.id] = { dias };
}

await topico(25, tk[NEIDE], { categoria: 'produtoras', titulo: 'Como vocês calculam o preço de uma peça de crochê?',
  corpo: 'Sempre fico na dúvida se estou cobrando pouco. A Bolsa Tulipa leva umas 12 horas de trabalho. Como vocês fazem a conta?' }, [
  [tk[ZENILDA], 'Eu faço assim: material + horas × R$ 15 + 10% para perda de linha. Fica justo e o cliente entende quando eu explico.'],
  [tk[MARLEI], 'Faço parecido, Neide. E não esqueça de contar o tempo de ir à feira e de embalar!'],
  [tk[FIOS], 'Para quem vende aqui, dou 10% de desconto no novelo de alpaca. Ajuda a baixar o custo do material.'],
  [tk[NEIDE], 'Refiz a conta e vi que estava cobrando quase metade do que devia. Obrigada, meninas!'],
  [tk[ATELIE], 'Conversa ótima! Vamos levar esse assunto para o encontro de sábado.'],
]);
await topico(22, c.mariana, { categoria: 'experiencias', produtora: SITIO, titulo: 'Agora faço a feira de sábado com a lista do site',
  corpo: 'Eu nunca ia à Feira do Produtor porque não sabia o que ia ter. Agora reservo pelo site durante a semana, retiro no sábado e ainda conheço outras barracas. Conheci a Rosa, do Sítio Boa Vista, e o queijo dela é o melhor da cidade!' }, [
  [tk[SITIO], 'Que alegria ler isso, Mariana! Te espero no sábado.'],
  [c.carlos, 'Mesma coisa aqui: comecei a ir à feira por causa do site.'],
]);
await topico(20, tk[LUCIA], { categoria: 'receitas', titulo: 'Receita do biscoito de nata da minha avó',
  corpo: '1 xícara de nata, 1 ovo, 1 colher de açúcar, pitada de sal e farinha de trigo até desgrudar das mãos. Modele, pincele gema e asse em forno médio por 20 minutos. O segredo é não sovar demais!' }, [
  [c.helena, 'Fiz e deu certo! Ficou igualzinho ao da feira.'],
  [tk[LUCIA], 'Que orgulho! Mas continua comprando o meu, hein? rs'],
]);
await topico(18, tk[SITIO], { categoria: 'produtoras', titulo: 'Rota de entrega conjunta às quintas?',
  corpo: 'Eu entrego no centro e em Bela Vista às quintas. Quem quiser pode juntar comigo: dividimos a gasolina e o cliente recebe tudo de uma vez.' }, [
  [tk[LUCIA], 'Topo! Minhas quitandas também saem às quintas.'],
  [tk[HORTA], 'Eu não faço entrega porque não tenho carro. Se der para levar as cestas de verdura, passo a oferecer entrega no site.'],
  [tk[SITIO], 'Combinado, Zé! Deixa as cestas aqui no sítio na quarta à noite.'],
  [adm, 'Que iniciativa bonita! Isso é economia solidária na prática.'],
  [tk[HORTA], 'Pronto: já liguei a entrega no site, com taxa de R$ 4, às quintas.'],
]);
await topico(15, tk[MARLEI], { categoria: 'produtoras', titulo: 'Dica de foto com o celular: luz da janela',
  corpo: 'Recebi uma reclamação justa: a cor da gola na foto estava diferente da peça. Refiz as fotos perto da janela, de manhã, com um pano branco atrás. Ficou outra coisa!' }, [
  [tk[ATELIE], 'Faço igual! E limpar a lente do celular faz milagre.'],
  [tk[NEIDE], 'Vou testar com as necessaires.'],
]);
await topico(12, c.antonio, { categoria: 'experiencias', produtora: HORTA, titulo: 'Aos 72 anos, aprendi a comprar pela internet',
  corpo: 'Meu neto me ensinou a usar o site. Faço o pedido de verduras e busco na horta do Zé, que fica perto de casa. Pago na hora, sem cartão, do jeito que eu gosto.' }, [
  [tk[HORTA], 'Seu Antônio é cliente de ouro! Sempre separo a couve mais bonita.'],
  [c.luana, 'Que bonito, seu Antônio!'],
]);
await topico(9, c.paulo, { categoria: 'duvidas', produtora: SITIO, titulo: 'Queijo minas pode ir para o congelador?',
  corpo: 'Comprei duas peças e acho que não vou dar conta de comer tudo nesta semana. Posso congelar?' }, [
  [tk[SITIO], 'Pode, mas a textura muda e ele esfarela. Melhor guardar no papel-manteiga, na parte menos fria da geladeira: dura uns 15 dias.'],
]);
await topico(6, tk[HORTA], { categoria: 'produtoras', titulo: 'Sobrou da reserva do site? Registrem a venda da feira',
  corpo: 'Aprendi que o que eu reservo para o site e não vende posso levar para a feira. É só clicar em Meus produtos > Vendi fora do site, que a loja baixa sozinha e ninguém compra on-line o que já foi vendido. No sábado vendi 3 cestas assim.' }, [
  [tk[SITIO], 'Fiz o mesmo com o queijo, funcionou direitinho!'],
  [tk[LUCIA], 'Vou fazer no sábado com os biscoitos.'],
  [c.cida, 'Sou nova por aqui e já anotei a dica. Obrigada, Zé!'],
]);
await topico(5, c.beatriz, { categoria: 'experiencias', titulo: 'Cesta de Natal só com produtoras daqui',
  corpo: 'Montei a cesta de fim de ano da firma num carrinho só: queijo e doce do Sítio, biscoitos da Lúcia e uma necessaire da Neide. Cada uma recebeu a sua parte direto, sem atravessador.' }, [
  [tk[LUCIA], 'Obrigada, Beatriz! Esse pedido fez minha semana.'],
  [adm, 'Que ideia boa para o fim de ano! A Feira de Natal da Economia Solidária vem aí, venham!'],
]);
await topico(4, tk[MARLEI], { categoria: 'geral', titulo: 'Oficina gratuita de crochê para iniciantes',
  corpo: 'No encontro de sábado (9h, Centro Comunitário) vamos ensinar correntinha e ponto baixo. Levo agulhas e linha para quem não tiver. São 15 vagas.' }, [
  [c.luana, 'Quero ir! Vou levar minha mãe.'],
  [c.fernanda, 'Eu também, vou de Rio Piracicaba!'],
  [tk[ZENILDA], 'Vou ajudar a ensinar!'],
]);

server.close();

// ---------------------------------------------------------------- ajuste das datas
const data = JSON.parse(readFileSync(BUILD_DB, 'utf8'));
const NOW = Date.now();
const H = 3600e3;
const D = 24 * H;
const iso = (t) => new Date(Math.min(t, NOW - 60e3)).toISOString();
/** Empurra para a manhã seguinte o que cairia de madrugada (ninguém responde às 3h). */
const daytime = (t) => {
  const d = new Date(t);
  if (d.getHours() >= 22) d.setDate(d.getDate() + 1);
  if (d.getHours() >= 22 || d.getHours() < 7) d.setHours(7 + Math.floor(rand() * 3), Math.floor(rand() * 60));
  return d.getTime();
};
let seed = 7;
const rand = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
const at = (dias, h0 = 8, h1 = 21) => { // um horário plausível de dias atrás
  const d = new Date(NOW - dias * D);
  d.setHours(h0 + Math.floor(rand() * (h1 - h0)), Math.floor(rand() * 60), 0, 0);
  return Math.min(d.getTime(), NOW - 30 * 60e3);
};

data.sessions = [];
for (const u of data.users) {
  const t = iso(at(meta.users[u.email] ?? 30));
  u.createdAt = t;
  u.consentAt = t;
}

// feiras que já aconteceram: os quatro sábados anteriores
const nextSat = data.fairs.find((f) => f.id === 'fe-produtor-0').data;
const pastFairs = [];
for (let w = 1; w <= 5; w += 1) {
  const d = new Date(`${nextSat}T12:00:00`);
  d.setDate(d.getDate() - 7 * w);
  const dataF = isoDate(d);
  pastFairs.push({ id: `fe-produtor-p${w}`, nome: 'Feira do Produtor', tipo: 'feira', endereco: 'Praça do Mercado · Centro', data: dataF, inicio: '07:00', fim: '12:00',
    descricao: 'Queijos, quitandas e verduras direto de quem produz.', produtoras: [SITIO, LUCIA, HORTA], criadaPor: { tipo: 'admin', nome: 'Interlaços' } });
  pastFairs.push({ id: `fe-croche-p${w}`, nome: 'Encontro semanal de crochê', tipo: 'encontro', endereco: 'Centro Comunitário, Rua das Acácias, 100 · Centro', data: dataF, inicio: '09:00', fim: '11:00',
    descricao: 'Troca de saberes e retirada de encomendas.', produtoras: [ATELIE, NEIDE, ZENILDA, MARLEI], criadaPor: { tipo: 'admin', nome: 'Interlaços' } });
}
data.fairs.push(...pastFairs);
const snap = ({ id, nome, tipo, endereco, data: d, inicio, fim }) => ({ id, nome, tipo, endereco, data: d, inicio, fim });
const fairAfter = (serie, t) => pastFairs.filter((f) => f.id.startsWith(serie) && new Date(`${f.data}T${f.inicio}`).getTime() > t + 12 * H)
  .sort((a, b) => a.data.localeCompare(b.data))[0];
const fairTime = (f, hh) => new Date(`${f.data}T${hh}`).getTime();

for (const o of data.orders) {
  const created = at(meta.orders[o.code].dias);
  o.createdAt = iso(created);
  for (const [maker, f] of Object.entries(o.fulfillment)) {
    const st = o.makerStatus[maker];
    let done = created + (1.5 + rand()) * D; // entrega ou retirada no local
    if (f.tipo === 'feira' && (st === 4 || st === 0)) {
      const past = fairAfter(f.feira.id.startsWith('fe-croche') ? 'fe-croche' : 'fe-produtor', created);
      if (past) { f.feira = snap(past); done = fairTime(past, '10:15'); }
    }
    if (o.makerPaid?.[maker]?.pago) o.makerPaid[maker].em = iso(done);
    if (o.makerCanceled?.[maker]) o.makerCanceled[maker].em = iso(created + (2 + rand() * 8) * H);
    if (o.reviews?.[maker]) { o.reviews[maker].em = iso(done + (5 + rand() * 20) * H); o.reviews[maker].editadaEm = null; }
  }
}

// vendas na feira: no último sábado (a da Lúcia, no anterior)
const lastSat = pastFairs.find((f) => f.id === 'fe-produtor-p1');
const prevSat = pastFairs.find((f) => f.id === 'fe-produtor-p2');
const lastCroche = pastFairs.find((f) => f.id === 'fe-croche-p1');
for (const s of data.sales) {
  const f = s.maker === LUCIA ? prevSat : s.maker === NEIDE ? lastCroche : lastSat;
  s.feira = snap(f);
  s.em = iso(fairTime(f, '12:30') + rand() * H);
}

for (const t of data.tickets) {
  const m = meta.tickets[t.code];
  let time = at(m.dias, 8, 18);
  t.createdAt = iso(time);
  t.mensagens.forEach((msg, i) => {
    if (i > 0) time = daytime(time + (1 + rand() * (m.dias > 2 ? 20 : 4)) * H);
    msg.em = iso(time);
  });
  t.updatedAt = iso(time + (m.status ? 2 * H : 0));
}

for (const t of data.topics) {
  const m = meta.topics[t.id];
  if (!m) continue; // tópicos de exemplo do seed já têm data
  let time = at(m.dias, 7, 20);
  t.createdAt = iso(time);
  for (const cm of t.comentarios) {
    time = daytime(time + (1 + rand() * (m.dias > 3 ? 18 : 6)) * H);
    cm.createdAt = iso(time);
  }
}

// guarda o banco de antes só na primeira vez (rodar de novo não apaga o backup original)
const BACKUP = DB_FILE.replace(/\.json$/, '.antes-da-demo.json');
if (existsSync(DB_FILE) && !existsSync(BACKUP)) copyFileSync(DB_FILE, BACKUP);
writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
rmSync(BUILD, { recursive: true, force: true });

console.log(`Dados de demonstração gravados em ${DB_FILE}`);
console.log(`  ${data.users.length} contas · ${data.orders.length} pedidos · ${data.tickets.length} chamados · ${data.topics.length} tópicos · ${data.sales.length} vendas na feira`);
console.log(`  Senha de todas as contas: ${SENHA}`);
console.log('  Cliente: mariana@exemplo.test · Produtora: boavista@exemplo.test · Nova produtora: cida@exemplo.test · Administração: ' + ADMIN);
