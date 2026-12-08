// Auditoria de ponta a ponta: perfil do cliente e da produtora, pedidos, avaliações, fórum,
// atendimento, sessão, exclusão de conta e o que fica salvo no disco.
// Sobe a API num banco temporário (não mexe em data/), percorre os fluxos como uma pessoa usaria
// e, no fim, reinicia o servidor no mesmo arquivo para conferir o que ficou salvo.
//   npm run auditoria   (sai com erro se alguma verificação falhar; o CI roda em todo push)
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../src/app.js';

const dir = mkdtempSync(join(tmpdir(), 'interlacos-audit-'));
const options = {
  dbFile: join(dir, 'db.json'), uploadsDir: join(dir, 'uploads'), admins: ['adm@a.test'],
  produtoras: { 'env@a.test': 'Sítio Boa Vista' }, signupsPerHour: 1000,
};
let server = createApp(options).listen(0);
await new Promise((r) => server.once('listening', r));
let base = `http://localhost:${server.address().port}/api`;

const results = [];
const check = (area, name, ok, detail = '') => results.push({ area, name, ok: !!ok, detail: ok ? '' : detail });
const PW = 'senha-teste-1';

async function call(path, { method = 'GET', token, body, raw, type, cookie, origin } = {}) {
  const headers = { 'x-auth-mode': 'bearer' };
  if (token) headers.authorization = `Bearer ${token}`;
  if (cookie) { headers.cookie = cookie; delete headers['x-auth-mode']; }
  if (origin) headers.origin = origin;
  if (body !== undefined) headers['content-type'] = 'application/json';
  if (raw) headers['content-type'] = type;
  const res = await fetch(base + path, { method, headers, body: raw ?? (body !== undefined ? JSON.stringify(body) : undefined) });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  return { status: res.status, body: data, headers: res.headers };
}
const signup = async (nome, email) => (await call('/auth/cadastro', { method: 'POST', body: { nome, email, senha: PW, aceite: true } })).body.token;
const enc = encodeURIComponent;
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

try {
  // ======================= CONTA DO CLIENTE =======================
  const A = 'Cliente';
  let r = await call('/auth/cadastro', { method: 'POST', body: { nome: 'Ana', email: 'ana@a.test', senha: PW } });
  check(A, 'cadastro sem aceitar os termos é recusado', r.status === 400, r.status);
  r = await call('/auth/cadastro', { method: 'POST', body: { nome: 'Ana', email: 'ana@a.test', senha: '123', aceite: true } });
  check(A, 'senha curta é recusada', r.status === 400, r.status);
  r = await call('/auth/cadastro', { method: 'POST', body: { nome: 'Ana', email: 'nao-e-email', senha: PW, aceite: true } });
  check(A, 'e-mail inválido é recusado', r.status === 400, r.status);
  r = await call('/auth/cadastro', { method: 'POST', body: { nome: '<b>Ana</b> Teixeira', email: 'Ana@A.test', senha: PW, aceite: true } });
  check(A, 'cadastro válido (e-mail normalizado em minúsculas)', r.status === 201 && r.body.usuario.email === 'ana@a.test', JSON.stringify(r.body));
  check(A, 'senha nunca volta na resposta', !JSON.stringify(r.body).includes(PW) && !('passwordHash' in r.body.usuario));
  const ana = r.body.token;
  r = await call('/auth/cadastro', { method: 'POST', body: { nome: 'Outra', email: 'ANA@a.test', senha: PW, aceite: true } });
  check(A, 'e-mail repetido (maiúsculas) é recusado', r.status === 409, r.status);
  r = await call('/auth/login', { method: 'POST', body: { email: 'ana@a.test', senha: 'errada123' } });
  check(A, 'login com senha errada → 401 com mensagem genérica', r.status === 401, r.status);
  r = await call('/auth/login', { method: 'POST', body: { email: 'ninguem@a.test', senha: 'errada123' } });
  check(A, 'login de e-mail inexistente dá a mesma resposta', r.status === 401, r.status);

  r = await call('/auth/eu', { method: 'PATCH', token: ana, body: { nome: 'Ana Teixeira', telefone: ' (31) 99999-1111 ' } });
  check(A, 'edita nome e celular (com trim)', r.status === 200 && r.body.name === 'Ana Teixeira' && r.body.phone === '(31) 99999-1111', JSON.stringify(r.body));
  r = await call('/auth/eu', { method: 'PATCH', token: ana, body: { nome: '' } });
  check(A, 'nome vazio é recusado', r.status === 400, r.status);
  r = await call('/auth/eu', { method: 'PATCH', token: ana, body: { email: 'trocado@a.test', role: 'produtora', admin: true } });
  check(A, 'campos extras (e-mail, papel, admin) são ignorados', r.status === 200 && r.body.email === 'ana@a.test' && r.body.role === 'cliente' && !r.body.admin, JSON.stringify(r.body));

  // endereços
  const END = { apelido: 'Casa', rua: 'Rua A, 10', bairro: 'Centro', cidade: 'João Monlevade', uf: 'mg', cep: '35930-000' };
  r = await call('/enderecos', { method: 'POST', token: ana, body: { ...END, cep: '123' } });
  check(A, 'CEP inválido é recusado', r.status === 400, r.status);
  r = await call('/enderecos', { method: 'POST', token: ana, body: { ...END, uf: 'XX' } });
  check(A, 'UF inválida é recusada', r.status === 400, r.status);
  r = await call('/enderecos', { method: 'POST', token: ana, body: END });
  const end1 = r.body[0];
  check(A, 'primeiro endereço vira o principal; UF em maiúscula; CEP formatado', r.status === 201 && end1.principal && end1.uf === 'MG' && end1.cep === '35930-000', JSON.stringify(r.body));
  r = await call('/enderecos', { method: 'POST', token: ana, body: { ...END, apelido: 'Trabalho', principal: true } });
  check(A, 'novo principal desmarca o anterior (só um principal)', r.body.filter((a) => a.principal).length === 1 && r.body.find((a) => a.principal).apelido === 'Trabalho', JSON.stringify(r.body));
  const end2 = r.body.find((a) => a.apelido === 'Trabalho');
  r = await call(`/enderecos/${end2.id}`, { method: 'DELETE', token: ana });
  check(A, 'apagar o principal passa o principal para outro', r.body.length === 1 && r.body[0].principal, JSON.stringify(r.body));

  const bruno = await signup('Bruno Costa', 'bruno@a.test');
  r = await call(`/enderecos/${end1.id}`, { method: 'PUT', token: bruno, body: END });
  check(A, 'outra pessoa não edita meu endereço (404)', r.status === 404, r.status);
  r = await call(`/enderecos/${end1.id}`, { method: 'DELETE', token: bruno });
  check(A, 'outra pessoa não apaga meu endereço (404)', r.status === 404, r.status);

  // favoritos
  r = await call('/favoritos/b1', { method: 'PUT', token: ana });
  r = await call('/favoritos/b1', { method: 'PUT', token: ana });
  check(A, 'favoritar duas vezes não duplica', JSON.stringify(r.body) === '["b1"]', JSON.stringify(r.body));
  r = await call('/favoritos/nao-existe', { method: 'PUT', token: ana });
  check(A, 'favoritar produto inexistente → 404', r.status === 404, r.status);

  // ======================= PRODUTORA: ATIVAÇÃO =======================
  const P = 'Produtora';
  const adm = await signup('Equipe', 'adm@a.test');
  const conviteCida = (await call('/admin/produtoras', { method: 'POST', token: adm, body: { email: 'cida@a.test', maker: 'Doces da Cida' } })).body;
  check(P, 'admin recebe código de convite ao liberar', /^[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(conviteCida.codigo), JSON.stringify(conviteCida));
  let cida = await signup('Aparecida Moreira', 'cida@a.test');
  check(P, 'conta nova com o e-mail liberado ainda é cliente', (await call('/auth/eu', { token: cida })).body.role === 'cliente');
  r = await call('/produtora/pedidos', { token: cida });
  check(P, 'sem ativar, a área da produtora é bloqueada (403)', r.status === 403, r.status);
  r = await call('/conta/produtora', { method: 'POST', token: cida, body: { codigo: conviteCida.codigo } });
  check(P, 'ativa com o código e vira produtora', r.status === 200 && r.body.role === 'produtora' && r.body.maker === 'Doces da Cida', JSON.stringify(r.body));
  r = await call('/conta/produtora', { method: 'POST', token: cida, body: { codigo: conviteCida.codigo } });
  check(P, 'o mesmo código não serve duas vezes', r.status === 400, r.status);
  const env = await signup('Zé Boa Vista', 'env@a.test');
  check(P, 'produtora do .env entra direto (configuração do servidor)', (await call('/auth/eu', { token: env })).body.role === 'produtora');

  // perfil e entrega
  r = await call('/produtora/perfil', { method: 'PUT', token: cida, body: { nota: 'Fogão a lenha', fazEntrega: false, pontos: [] } });
  check(P, 'sem entrega, sem local e sem feira é recusado', r.status === 400, r.status);
  r = await call('/produtora/perfil', { method: 'PUT', token: cida, body: {
    nota: 'Fogão a lenha', fazEntrega: true, taxaEntrega: 5.555, areaEntrega: 'Centro',
    bio: 'Doces de quintal.', whatsapp: '(31) 98888-7777', exibirWhatsapp: false,
    pontos: [{ tipo: 'casa', nome: 'Casa da Cida', endereco: 'Rua B, 5', quando: 'Sáb. 8h' }] } });
  check(P, 'salva perfil; taxa arredondada em centavos; WhatsApp só números', r.status === 200 && r.body.taxaEntrega === 5.56 && r.body.whatsapp === '31988887777' && r.body.pontos.length === 1, JSON.stringify(r.body));
  const ponto = r.body.pontos[0];
  let pub = (await call('/produtoras')).body.find((m) => m.name === 'Doces da Cida');
  check(P, 'WhatsApp não aparece em público sem consentimento', pub && pub.whatsapp === null, JSON.stringify(pub));
  await call('/produtora/perfil', { method: 'PUT', token: cida, body: { ...r.body, exibirWhatsapp: true } });
  pub = (await call('/produtoras')).body.find((m) => m.name === 'Doces da Cida');
  check(P, 'com consentimento, o WhatsApp aparece', pub.whatsapp === '31988887777', JSON.stringify(pub));
  r = await call('/produtora/perfil', { method: 'PUT', token: cida, body: { ...r.body, pontos: [{ id: ponto.id, tipo: 'casa', nome: 'Casa da Cida', endereco: 'Rua B, 5', quando: 'Sáb. 8h' }] } });
  check(P, 'editar o perfil mantém o id do local (pedidos antigos)', r.body.pontos[0].id === ponto.id, JSON.stringify(r.body.pontos));
  r = await call('/produtora/perfil/foto', { method: 'PUT', token: cida, raw: PNG, type: 'image/png' });
  check(P, 'foto de perfil salva', r.status === 200 && /^\/api\/uploads\/perfil-/.test(r.body.foto), JSON.stringify(r.body));

  // produtos
  r = await call('/produtora/produtos', { method: 'POST', token: cida, body: { name: 'Goiabada', desc: 'Cascão', category: 'quitandas', price: '20', stock: 5, maker: 'Sítio Boa Vista', id: 'b1' } });
  const goiabada = r.body;
  check(P, 'cria produto (id e produtora definidos pelo servidor)', r.status === 201 && goiabada.maker === 'Doces da Cida' && goiabada.id !== 'b1', JSON.stringify(r.body));
  r = await call('/produtora/produtos', { method: 'POST', token: cida, body: { name: 'X', category: 'quitandas', price: 0, stock: 1 } });
  check(P, 'produto com nome curto / preço zero é recusado', r.status === 400, r.status);
  r = await call(`/produtora/produtos/${goiabada.id}`, { method: 'PUT', token: cida, body: { price: 22.5, maker: 'Outra' } });
  check(P, 'edição parcial troca só o preço; produtora não muda', r.body.price === 22.5 && r.body.maker === 'Doces da Cida' && r.body.name === 'Goiabada', JSON.stringify(r.body));
  r = await call('/produtora/produtos/b1', { method: 'PUT', token: cida, body: { price: 1 } });
  check(P, 'não edita produto de outra produtora (404)', r.status === 404, r.status);
  r = await call('/produtora/produtos/b1/foto', { method: 'PUT', token: cida, raw: PNG, type: 'image/png' });
  check(P, 'não troca foto de produto de outra produtora (404)', r.status === 404, r.status);
  await call(`/produtora/produtos/${goiabada.id}`, { method: 'PUT', token: cida, body: { active: false } });
  check(P, 'produto pausado some da loja', !(await call('/produtos')).body.some((p) => p.id === goiabada.id));
  check(P, 'produto pausado continua na lista dela', (await call('/produtora/produtos', { token: cida })).body.some((p) => p.id === goiabada.id));
  r = await call(`/favoritos/${goiabada.id}`, { method: 'PUT', token: ana });
  check(P, 'produto pausado não pode ser favoritado', r.status === 404, r.status);
  await call(`/produtora/produtos/${goiabada.id}`, { method: 'PUT', token: cida, body: { active: true } });

  // ======================= PEDIDO, ANDAMENTO E PAGAMENTO =======================
  const O = 'Pedido';
  r = await call('/pedidos', { method: 'POST', token: ana, body: { itens: [{ id: goiabada.id, qtd: 2 }], recebimento: { 'Doces da Cida': { tipo: 'retirada', pontoId: ponto.id } } } });
  const pedido = r.body;
  check(O, 'cliente faz pedido com retirada', r.status === 201 && pedido.aPagar === 45, JSON.stringify(r.body));
  check(O, 'estoque baixa na hora', (await call('/produtora/produtos', { token: cida })).body.find((p) => p.id === goiabada.id).stock === 3);
  r = await call('/pedidos', { method: 'POST', token: ana, body: { itens: [{ id: goiabada.id, qtd: 1 }], recebimento: { 'Doces da Cida': { tipo: 'entrega' } }, enderecoId: 'nao-existe' } });
  check(O, 'entrega sem endereço válido é recusada', r.status === 400, r.status);
  r = await call('/pedidos', { method: 'POST', token: ana, body: { itens: [{ id: goiabada.id, qtd: 99 }], recebimento: { 'Doces da Cida': { tipo: 'retirada', pontoId: ponto.id } } } });
  check(O, 'mais do que o estoque é recusado (409)', r.status === 409, r.status);
  r = await call(`/pedidos/${enc(pedido.code)}`, { token: bruno });
  check(O, 'outra pessoa não vê o pedido (404)', r.status === 404, r.status);
  r = await call('/produtora/pedidos', { token: env });
  check(O, 'outra produtora não vê o pedido', !r.body.some((o) => o.code === pedido.code));
  r = await call('/produtora/pedidos', { token: cida });
  const vistoPelaCida = r.body.find((o) => o.code === pedido.code);
  check(O, 'produtora vê o pedido com nome e contato de quem comprou', vistoPelaCida?.customer?.name === 'Ana Teixeira' && vistoPelaCida.customer.phone === '(31) 99999-1111', JSON.stringify(vistoPelaCida));
  check(O, 'na retirada, a produtora não recebe o endereço do cliente', vistoPelaCida.address === null, JSON.stringify(vistoPelaCida.address));
  r = await call(`/produtora/pedidos/${enc(pedido.code)}`, { method: 'PATCH', token: env, body: { status: 2 } });
  check(O, 'outra produtora não mexe no pedido (404)', r.status === 404, r.status);
  r = await call(`/produtora/pedidos/${enc(pedido.code)}`, { method: 'PATCH', token: cida, body: { status: 4 } });
  check(O, 'não pula etapas (1 → 4 recusado)', r.status === 409, r.status);
  r = await call(`/pedidos/${enc(pedido.code)}/avaliacao`, { method: 'PUT', token: ana, body: { produtora: 'Doces da Cida', nota: 5, aspectos: { produto: 5, descricao: 5, atendimento: 5, recebimento: 5 }, recomenda: 10 } });
  check(O, 'não avalia antes de receber (409)', r.status === 409, r.status);
  for (const s of [2, 3, 4]) await call(`/produtora/pedidos/${enc(pedido.code)}`, { method: 'PATCH', token: cida, body: { status: s } });
  r = await call(`/produtora/pedidos/${enc(pedido.code)}`, { method: 'PATCH', token: cida, body: { pago: true } });
  check(O, 'produtora avança até entregue e registra o pagamento', r.body.status === 4 && r.body.pago === true, JSON.stringify(r.body));
  r = await call(`/pedidos/${enc(pedido.code)}`, { token: ana });
  check(O, 'cliente vê "Entregue" e "Pago"', r.body.status === 4 && r.body.pago === true && r.body.porProdutora['Doces da Cida'].pago, JSON.stringify(r.body));
  r = await call(`/pedidos/${enc(pedido.code)}/cancelar`, { method: 'POST', token: ana, body: {} });
  check(O, 'pedido entregue não pode ser cancelado pelo cliente', r.status === 409, r.status);
  check(O, 'cliente não vê userId nem pagamento interno', !('userId' in r.body) && !('makerPaid' in (await call(`/pedidos/${enc(pedido.code)}`, { token: ana })).body));

  // cancelamento pela produtora
  r = await call('/pedidos', { method: 'POST', token: ana, body: { itens: [{ id: goiabada.id, qtd: 1 }], recebimento: { 'Doces da Cida': { tipo: 'retirada', pontoId: ponto.id } } } });
  const pedido2 = r.body;
  r = await call(`/produtora/pedidos/${enc(pedido2.code)}`, { method: 'PATCH', token: cida, body: { cancelar: true, motivo: 'x' } });
  check(O, 'recusar exige motivo', r.status === 400, r.status);
  r = await call(`/produtora/pedidos/${enc(pedido2.code)}`, { method: 'PATCH', token: cida, body: { cancelar: true, motivo: 'Acabou a goiaba' } });
  check(O, 'produtora recusa com motivo', r.status === 200 && r.body.cancelado?.tipo === 'recusado', JSON.stringify(r.body));
  r = await call(`/pedidos/${enc(pedido2.code)}`, { token: ana });
  check(O, 'cliente vê a recusa, o motivo e nada a pagar', r.body.status === 0 && r.body.porProdutora['Doces da Cida'].cancelado.motivo === 'Acabou a goiaba' && r.body.aPagar === 0, JSON.stringify(r.body));
  check(O, 'estoque volta depois da recusa', (await call('/produtora/produtos', { token: cida })).body.find((p) => p.id === goiabada.id).stock === 3);

  // ======================= AVALIAÇÕES =======================
  const R = 'Avaliações';
  const review = { produtora: 'Doces da Cida', nota: 4, aspectos: { produto: 5, descricao: 4, atendimento: 4, recebimento: 3 }, recomenda: 9, conselho: 'A embalagem pode ser mais firme.' };
  r = await call(`/pedidos/${enc(pedido.code)}/avaliacao`, { method: 'PUT', token: ana, body: { ...review, nota: 6 } });
  check(R, 'nota fora de 1–5 é recusada', r.status === 400, r.status);
  r = await call(`/pedidos/${enc(pedido.code)}/avaliacao`, { method: 'PUT', token: ana, body: { ...review, produtora: 'Sítio Boa Vista' } });
  check(R, 'não avalia produtora que não está no pedido', r.status === 400, r.status);
  r = await call(`/pedidos/${enc(pedido.code)}/avaliacao`, { method: 'PUT', token: bruno, body: review });
  check(R, 'outra pessoa não avalia meu pedido (404)', r.status === 404, r.status);
  r = await call(`/pedidos/${enc(pedido.code)}/avaliacao`, { method: 'PUT', token: ana, body: review });
  check(R, 'cliente avalia depois da entrega', r.status === 200 && r.body.porProdutora['Doces da Cida'].avaliacao.nota === 4, JSON.stringify(r.body));
  r = await call(`/pedidos/${enc(pedido.code)}/avaliacao/foto?produtora=${enc('Doces da Cida')}`, { method: 'PUT', token: ana, raw: PNG, type: 'image/png' });
  const fotoAv = r.body.porProdutora?.['Doces da Cida']?.avaliacao?.foto;
  check(R, 'foto da avaliação salva', r.status === 200 && !!fotoAv, JSON.stringify(r.body));
  r = await call(`/pedidos/${enc(pedido.code)}/avaliacao`, { method: 'PUT', token: ana, body: { ...review, nota: 5 } });
  check(R, 'editar a avaliação mantém a foto e marca "editada"', r.body.porProdutora['Doces da Cida'].avaliacao.foto === fotoAv && !!r.body.porProdutora['Doces da Cida'].avaliacao.editadaEm, JSON.stringify(r.body.porProdutora));
  pub = (await call('/produtoras')).body.find((m) => m.name === 'Doces da Cida');
  check(R, 'em público aparece só a média e o total', pub.avaliacao.media === 5 && pub.avaliacao.total === 1 && !JSON.stringify(pub).includes('embalagem'), JSON.stringify(pub.avaliacao));
  r = await call('/produtora/avaliacoes', { token: cida });
  check(R, 'a produtora vê o recado, a foto e o primeiro nome do cliente', r.body.avaliacoes[0]?.conselho === review.conselho && r.body.avaliacoes[0].cliente === 'Ana' && r.body.avaliacoes[0].foto === fotoAv && !('userId' in r.body.avaliacoes[0]), JSON.stringify(r.body));
  check(R, 'resumo: média por aspecto e recomendação (NPS)', r.body.resumo.total === 1 && r.body.resumo.nps === 100 && r.body.resumo.aspectos.recebimento === 3, JSON.stringify(r.body.resumo));
  r = await call('/produtora/avaliacoes', { token: env });
  check(R, 'outra produtora não vê essa avaliação', r.body.avaliacoes.length === 0, JSON.stringify(r.body));
  r = await call(`/produtora/pedidos/${enc(pedido.code)}`, { method: 'PATCH', token: cida, body: { status: 3 } });
  check(R, 'depois de avaliado, o pedido não volta de etapa', r.status === 409, r.status);

  // ======================= FÓRUM =======================
  const F = 'Fórum';
  r = await call('/forum/topicos', { method: 'POST', body: { titulo: 'Sem login', corpo: 'Não deveria entrar.', categoria: 'geral' } });
  check(F, 'criar tópico exige login', r.status === 401, r.status);
  r = await call('/forum/topicos', { method: 'POST', token: ana, body: { titulo: 'Oi', corpo: 'curto', categoria: 'geral' } });
  check(F, 'título e texto curtos são recusados', r.status === 400, r.status);
  r = await call('/forum/topicos', { method: 'POST', token: ana, body: { titulo: 'Receita de goiabada', corpo: 'Alguém tem dica? <script>alert(1)</script>', categoria: 'receitas', produtora: 'Doces da Cida' } });
  const topico = r.body;
  check(F, 'cria tópico ligado a uma produtora', r.status === 201 && topico.produtora === 'Doces da Cida', JSON.stringify(r.body));
  check(F, 'autor aparece como "Ana T." (sem sobrenome nem e-mail)', topico.autor.nome === 'Ana T.' && !JSON.stringify(topico).includes('ana@a.test'), JSON.stringify(topico.autor));
  r = await call(`/forum/topicos/${topico.id}`);
  check(F, 'texto é guardado como texto (o site escapa o HTML)', r.body.corpo.includes('<script>'), r.body.corpo);
  r = await call(`/forum/topicos/${topico.id}/comentarios`, { method: 'POST', token: cida, body: { corpo: 'Uso goiaba bem madura!' } });
  const coment = r.body;
  check(F, 'produtora comenta e aparece com o nome da produção', r.status === 201 && coment.autor.nome === 'Doces da Cida' && coment.autor.papel === 'produtora', JSON.stringify(r.body));
  r = await call(`/forum/topicos?produtora=${enc('Doces da Cida')}`);
  check(F, 'filtro por produtora lista o tópico com 1 resposta', r.body.length === 1 && r.body[0].respostas === 1, JSON.stringify(r.body));
  r = await call(`/forum/topicos?q=GOIABADA`);
  check(F, 'busca ignora maiúsculas/acentos', r.body.some((t) => t.id === topico.id));
  r = await call(`/forum/topicos/${topico.id}/comentarios/${coment.id}`, { method: 'DELETE', token: ana });
  check(F, 'quem não escreveu não remove o comentário (403)', r.status === 403, r.status);
  r = await call(`/forum/topicos/${topico.id}`, { token: ana });
  check(F, '"podeRemover" certo para cada pessoa', r.body.podeRemover === true && r.body.comentarios[0].podeRemover === false, JSON.stringify(r.body));
  r = await call(`/forum/topicos/${topico.id}/comentarios/${coment.id}`, { method: 'DELETE', token: adm });
  check(F, 'a equipe modera (remove comentário)', r.status === 204, r.status);
  r = await call(`/forum/topicos/${topico.id}`);
  check(F, 'comentário removido some o texto mas a conversa fica', r.body.comentarios[0].removido === true && !('corpo' in r.body.comentarios[0]) && r.body.respostas === 0, JSON.stringify(r.body.comentarios));
  r = await call('/forum/topicos', { method: 'POST', token: ana, body: { titulo: 'Categoria falsa', corpo: 'Texto com tamanho suficiente.', categoria: 'constructor' } });
  check(F, 'categoria inexistente/herdada é recusada', r.status === 400, r.status);

  // ======================= ATENDIMENTO (conversas) =======================
  const T = 'Atendimento';
  r = await call('/atendimentos', { method: 'POST', token: ana, body: { tipo: 'reclamacao', assunto: 'Goiabada', mensagem: 'Veio com a tampa solta.', pedido: pedido.code } });
  const ticket = r.body;
  check(T, 'cliente abre chamado sobre o pedido; a produtora do pedido acompanha', r.status === 201 && ticket.produtoras.includes('Doces da Cida'), JSON.stringify(r.body));
  r = await call(`/atendimentos/${ticket.code}`, { token: bruno });
  check(T, 'outra pessoa não vê o chamado (404)', r.status === 404, r.status);
  r = await call(`/atendimentos/${ticket.code}`, { token: env });
  check(T, 'produtora fora do pedido não vê o chamado', r.status === 404, r.status);
  r = await call(`/atendimentos/${ticket.code}`, { token: cida });
  check(T, 'produtora do pedido vê, sem o e-mail do cliente', r.status === 200 && !('email' in r.body.autor), JSON.stringify(r.body.autor));
  r = await call(`/atendimentos/${ticket.code}/mensagens`, { method: 'POST', token: cida, body: { texto: 'Desculpe! Troco no sábado.' } });
  check(T, 'produtora responde como produtora', r.body.mensagens.at(-1).autor.tipo === 'produtora', JSON.stringify(r.body.mensagens.at(-1)));
  r = await call(`/atendimentos/${ticket.code}`, { token: adm });
  check(T, 'a equipe vê o e-mail de quem abriu', r.body.autor.email === 'ana@a.test', JSON.stringify(r.body.autor));
  r = await call(`/atendimentos/${ticket.code}`, { method: 'PATCH', token: cida, body: { status: 'resolvido' } });
  check(T, 'produtora não muda o andamento (403)', r.status === 403, r.status);
  r = await call(`/atendimentos/${ticket.code}`, { method: 'PATCH', token: ana, body: { status: 'resolvido' } });
  check(T, 'quem abriu encerra o chamado', r.body.status === 'resolvido', JSON.stringify(r.body.status));
  r = await call(`/atendimentos/${ticket.code}/mensagens`, { method: 'POST', token: ana, body: { texto: 'Na verdade, ainda não trocaram.' } });
  check(T, 'escrever de novo reabre o chamado', r.body.status === 'aberto', r.body.status);
  r = await call('/atendimentos', { method: 'POST', token: bruno, body: { tipo: 'duvida', assunto: 'Pedido alheio', mensagem: 'Quero ver um pedido que não é meu.', pedido: pedido.code } });
  check(T, 'não abre chamado citando pedido de outra pessoa', r.status === 400, r.status);

  // ======================= VENDAS FORA DO SITE =======================
  r = await call(`/produtora/produtos/${goiabada.id}/venda-fora`, { method: 'POST', token: cida, body: { qtd: 50 } });
  check(P, 'venda fora maior que a reserva do site é recusada', r.status === 409, r.status);
  r = await call(`/produtora/produtos/${goiabada.id}/venda-fora`, { method: 'POST', token: cida, body: { qtd: 2 } });
  const venda = r.body.venda;
  check(P, 'venda fora baixa a reserva do site', r.status === 201 && r.body.produto.stock === 1 && r.body.produto.vendidoFora === 2, JSON.stringify(r.body.produto));
  r = await call(`/produtora/vendas/${venda.id}`, { method: 'DELETE', token: env });
  check(P, 'outra produtora não desfaz a venda (404)', r.status === 404, r.status);
  r = await call(`/produtora/vendas/${venda.id}`, { method: 'DELETE', token: cida });
  check(P, 'desfazer devolve as unidades', r.body.produto.stock === 3, JSON.stringify(r.body));

  // ======================= SESSÃO E SEGURANÇA =======================
  const S = 'Sessão';
  const login = await fetch(`${base}/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'ana@a.test', senha: PW }) });
  const cookie = login.headers.get('set-cookie').split(';')[0];
  check(S, 'site recebe cookie HttpOnly e nenhum token no corpo', !(await login.json()).token && /HttpOnly/i.test(login.headers.get('set-cookie')));
  r = await call('/enderecos', { method: 'POST', cookie, origin: 'https://golpe.example', body: END });
  check(S, 'pedido com cookie vindo de outro site é recusado (403)', r.status === 403, r.status);
  r = await call('/auth/eu', { method: 'DELETE', token: ana, body: { senha: 'errada' } });
  check(S, 'excluir conta exige a senha', r.status === 401, r.status);

  // ======================= EXCLUSÃO DE CONTA =======================
  const D = 'Excluir conta';
  r = await call('/auth/eu', { method: 'DELETE', token: cida, body: { senha: PW } });
  check(D, 'produtora sem pedidos em andamento exclui a conta', r.status === 204, r.status);
  const intrusa = await signup('Intrusa', 'cida@a.test');
  r = await call('/auth/eu', { token: intrusa });
  check(D, 'quem recria a conta com o e-mail da produtora excluída NÃO vira produtora', r.body.role === 'cliente', `role=${r.body.role}, maker=${r.body.maker}`);
  check(D, 'produtos da produtora excluída saem da loja', !(await call('/produtos')).body.some((p) => p.maker === 'Doces da Cida'), 'produtos continuam à venda sem dona');
  check(D, 'pedido e avaliação continuam no histórico do cliente', (await call(`/pedidos/${enc(pedido.code)}`, { token: ana })).body.porProdutora['Doces da Cida'].avaliacao.nota === 5);

  r = await call('/pedidos', { method: 'POST', token: bruno, body: { itens: [{ id: 'b1', qtd: 1 }], recebimento: { 'Sítio Boa Vista': (await call('/produtoras')).body.find((m) => m.name === 'Sítio Boa Vista').fazEntrega ? { tipo: 'entrega' } : { tipo: 'retirada' } } } });
  r = await call('/auth/eu', { method: 'DELETE', token: ana, body: { senha: PW } });
  check(D, 'cliente sem pedido em andamento exclui a conta', r.status === 204, r.status);
  r = await call(`/forum/topicos/${topico.id}`);
  check(D, 'tópico de quem excluiu mostra "Conta excluída"', r.body.autor.nome === 'Conta excluída', JSON.stringify(r.body.autor));
  r = await call('/auth/login', { method: 'POST', body: { email: 'ana@a.test', senha: PW } });
  check(D, 'conta excluída não entra mais', r.status === 401, r.status);
  const raw = readFileSync(options.dbFile, 'utf8');
  check(D, 'e-mail, telefone e endereço da conta excluída saem do banco', !raw.includes('ana@a.test') && !raw.includes('99999-1111') && !raw.includes('Rua A, 10'), 'ainda há dados pessoais no db.json');

  // ======================= PERSISTÊNCIA =======================
  const PS = 'Salvo no disco';
  await new Promise((res) => server.close(res));
  server = createApp(options).listen(0);
  await new Promise((res) => server.once('listening', res));
  base = `http://localhost:${server.address().port}/api`;
  const bruno2 = (await call('/auth/login', { method: 'POST', body: { email: 'bruno@a.test', senha: PW } })).body.token;
  check(PS, 'depois de reiniciar, a conta entra', !!bruno2);
  check(PS, 'tópico do fórum continua lá', (await call(`/forum/topicos/${topico.id}`)).status === 200);
  check(PS, 'chamado continua lá (com 3 mensagens)', (await call(`/atendimentos/${ticket.code}`, { token: adm })).body.mensagens.length === 3);
  const envProf = (await call('/produtora/perfil', { token: (await call('/auth/login', { method: 'POST', body: { email: 'env@a.test', senha: PW } })).body.token })).status;
  check(PS, 'a área da produtora do .env abre depois de reiniciar', envProf === 200, envProf);
} catch (err) {
  check('ERRO', err.stack, false, err.message);
} finally {
  await new Promise((res) => server.close(res));
  rmSync(dir, { recursive: true, force: true });
}

const byArea = {};
for (const r of results) (byArea[r.area] ??= []).push(r);
let fails = 0;
for (const [area, list] of Object.entries(byArea)) {
  const bad = list.filter((r) => !r.ok);
  fails += bad.length;
  console.log(`${bad.length ? '✗' : '✓'} ${area}: ${list.length - bad.length}/${list.length}`);
  for (const b of bad) console.log(`    FALHOU: ${b.name}  →  ${String(b.detail).slice(0, 300)}`);
}
console.log(`\nTotal: ${results.length - fails}/${results.length} verificações ok`);
process.exitCode = fails ? 1 : 0;
