import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../src/app.js';
import { MAKERS } from '../src/data/seed.js';

// Escolhas de recebimento prontas para os testes (o servidor só olha as produtoras do pedido).
const RETIRADA = Object.fromEntries(MAKERS.map((m) => [m.name, m.pontos[0] ? { tipo: 'retirada', pontoId: m.pontos[0].id } : { tipo: 'entrega' }]));
const ENTREGA = Object.fromEntries(MAKERS.map((m) => [m.name, m.fazEntrega ? { tipo: 'entrega' } : RETIRADA[m.name]]));

let server;
let base;
const uploadsDir = mkdtempSync(join(tmpdir(), 'interlacos-test-'));

before(async () => {
  server = createApp({ produtoras: { 'boavista@teste.com': 'Sítio Boa Vista' }, admins: ['adm@teste.com'], uploadsDir }).listen(0); // banco em memória, porta livre
  await new Promise((r) => server.once('listening', r));
  base = `http://localhost:${server.address().port}/api`;
});
after(() => {
  server.close();
  rmSync(uploadsDir, { recursive: true, force: true });
});

const call = async (path, { method = 'GET', body, token } = {}) => {
  const res = await fetch(base + path, {
    method,
    headers: {
      ...(body ? { 'content-type': 'application/json' } : {}),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
};

test('lista e filtra produtos', async () => {
  const all = await call('/produtos');
  assert.equal(all.status, 200);
  assert.equal(all.body.length, 13);

  const lat = await call('/produtos?categoria=laticinios');
  assert.deepEqual(lat.body.map((p) => p.id), ['l1', 'l2']);
  assert.equal(lat.body[0].tag, 'Da roça');

  const busca = await call('/produtos?busca=LA DE ALPACA');
  assert.deepEqual(busca.body.map((p) => p.id), ['i1']);

  assert.equal((await call('/produtos/zz')).status, 404);
  assert.equal((await call('/produtos?categoria=xyz')).status, 400);
});

test('cadastro, login, perfil e pedido', async () => {
  const cad = await call('/auth/cadastro', { method: 'POST', body: { nome: 'Ana', email: 'Ana@Teste.com', senha: '123456' } });
  assert.equal(cad.status, 201);
  assert.equal(cad.body.usuario.email, 'ana@teste.com');
  assert.equal(cad.body.usuario.passwordHash, undefined);

  const dup = await call('/auth/cadastro', { method: 'POST', body: { nome: 'Ana', email: 'ana@teste.com', senha: '123456' } });
  assert.equal(dup.status, 409);

  assert.equal((await call('/auth/login', { method: 'POST', body: { email: 'ana@teste.com', senha: 'errada' } })).status, 401);
  const login = await call('/auth/login', { method: 'POST', body: { email: 'ana@teste.com', senha: '123456' } });
  assert.equal(login.status, 200);
  const { token } = login.body;

  assert.equal((await call('/pedidos')).status, 401);

  const semEndereco = await call('/pedidos', { method: 'POST', token, body: { itens: [{ id: 'b1', qtd: 1 }], recebimento: ENTREGA } });
  assert.equal(semEndereco.status, 400);

  const enderecos = await call('/enderecos', {
    method: 'POST', token,
    body: { rua: 'Rua A, 10', bairro: 'Centro', cidade: 'João Monlevade', uf: 'mg', cep: '35930000' },
  });
  assert.equal(enderecos.status, 201);
  assert.equal(enderecos.body[0].principal, true);
  assert.equal(enderecos.body[0].cep, '35930-000');

  const pedido = await call('/pedidos', {
    method: 'POST', token,
    body: { itens: [{ id: 'b1', qtd: 1 }, { id: 'q1', qtd: 2 }], recebimento: ENTREGA, enderecoId: enderecos.body[0].id, total: 1 },
  });
  assert.equal(pedido.body.address.rua, 'Rua A, 10');
  assert.equal(pedido.status, 201);
  assert.equal(pedido.body.subtotal, 128);
  assert.equal(pedido.body.shipping, 15); // entrega do Ateliê (10) + da Lúcia (5)
  assert.equal(pedido.body.total, 143); // ignora o "total" enviado pelo navegador
  assert.equal(pedido.body.statusLabel, 'Recebido');

  const lista = await call('/pedidos', { token });
  assert.equal(lista.body.length, 1);

  const eu = await call('/auth/eu', { method: 'PATCH', token, body: { telefone: '(31) 9 0000-0000' } });
  assert.equal(eu.body.phone, '(31) 9 0000-0000');

  assert.equal((await call('/auth/sair', { method: 'POST', token })).status, 204);
  assert.equal((await call('/auth/eu', { token })).status, 401);
});

test('valida o pedido', async () => {
  const { body: { token } } = await call('/auth/cadastro', { method: 'POST', body: { nome: 'Bia', email: 'bia@teste.com', senha: '123456' } });
  assert.equal((await call('/pedidos', { method: 'POST', token, body: { itens: [], recebimento: ENTREGA } })).status, 400);
  assert.equal((await call('/pedidos', { method: 'POST', token, body: { itens: [{ id: 'b1', qtd: 1 }], recebimento: { 'Ateliê Interlaços': { tipo: 'drone' } } } })).status, 400);
  assert.equal((await call('/pedidos', { method: 'POST', token, body: { itens: [{ id: 'b1', qtd: 0 }], recebimento: RETIRADA } })).status, 400);
  assert.equal((await call('/pedidos', { method: 'POST', token, body: { itens: [{ id: 'b2', qtd: 50 }], recebimento: RETIRADA } })).status, 409);
});

test('favoritos e endereços', async () => {
  const { body: { token } } = await call('/auth/cadastro', { method: 'POST', body: { nome: 'Caio', email: 'caio@teste.com', senha: '123456' } });
  assert.deepEqual((await call('/favoritos/l1', { method: 'PUT', token })).body, ['l1']);
  assert.deepEqual((await call('/favoritos/l1', { method: 'PUT', token })).body, ['l1']); // não duplica
  assert.equal((await call('/favoritos/zz', { method: 'PUT', token })).status, 404);
  assert.deepEqual((await call('/auth/eu', { token })).body.favorites, ['l1']);
  assert.deepEqual((await call('/favoritos/l1', { method: 'DELETE', token })).body, []);

  const base = { rua: 'Rua B, 2', bairro: 'Centro', cidade: 'Itabira', uf: 'MG', cep: '35900-000' };
  assert.equal((await call('/enderecos', { method: 'POST', token, body: { ...base, cep: '123' } })).status, 400);
  assert.equal((await call('/enderecos', { method: 'POST', token, body: { ...base, uf: 'XX' } })).status, 400);
  const [casa] = (await call('/enderecos', { method: 'POST', token, body: base })).body;
  const lista = (await call('/enderecos', { method: 'POST', token, body: { ...base, apelido: 'Trabalho', principal: true } })).body;
  assert.deepEqual(lista.map((a) => [a.apelido, a.principal]), [['Casa', false], ['Trabalho', true]]);

  const depois = (await call(`/enderecos/${lista[1].id}`, { method: 'DELETE', token })).body;
  assert.deepEqual(depois.map((a) => [a.id, a.principal]), [[casa.id, true]]); // o que sobrou vira principal
});

test('área da produtora', async () => {
  const cliente = (await call('/auth/cadastro', { method: 'POST', body: { nome: 'Duda', email: 'duda@teste.com', senha: '123456' } })).body.token;
  const prod = await call('/auth/cadastro', { method: 'POST', body: { nome: 'Rosa', email: 'BoaVista@teste.com', senha: '123456' } });
  assert.equal(prod.body.usuario.role, 'produtora');
  assert.equal(prod.body.usuario.maker, 'Sítio Boa Vista');
  const produtora = prod.body.token;

  assert.equal((await call('/produtora/pedidos', { token: cliente })).status, 403);

  const { body: pedido } = await call('/pedidos', {
    method: 'POST', token: cliente,
    body: { itens: [{ id: 'l1', qtd: 1 }, { id: 'h1', qtd: 1 }], recebimento: RETIRADA },
  });

  const { body: lista } = await call('/produtora/pedidos', { token: produtora });
  const visto = lista.find((o) => o.code === pedido.code);
  assert.deepEqual(visto.items.map((i) => i.id), ['l1']); // só os itens dela
  assert.equal(visto.subtotal, 38);
  assert.equal(visto.customer.name, 'Duda');
  assert.deepEqual(visto.otherMakers, ['Horta do Zé']);

  const code = encodeURIComponent(pedido.code);
  assert.equal((await call(`/produtora/pedidos/${code}`, { method: 'PATCH', token: produtora, body: { status: 9 } })).status, 400);
  const atualizado = await call(`/produtora/pedidos/${code}`, { method: 'PATCH', token: produtora, body: { status: 4 } });
  assert.equal(atualizado.body.statusLabel, 'Entregue');

  // para o cliente, o pedido anda no ritmo da produtora mais atrasada
  const doCliente = (await call('/pedidos', { token: cliente })).body.find((o) => o.code === pedido.code);
  assert.equal(doCliente.status, 1);
  assert.equal(doCliente.makerStatus['Sítio Boa Vista'], 4);
  assert.equal(doCliente.userId, undefined);

  // pedido sem itens dela
  const { body: outro } = await call('/pedidos', { method: 'POST', token: cliente, body: { itens: [{ id: 'q2', qtd: 1 }], recebimento: RETIRADA } });
  assert.equal((await call(`/produtora/pedidos/${encodeURIComponent(outro.code)}`, { method: 'PATCH', token: produtora, body: { status: 2 } })).status, 404);
});

test('produtora cadastra e edita produtos', async () => {
  const produtora = (await call('/auth/cadastro', { method: 'POST', body: { nome: 'Rosa', email: 'boavista@teste.com', senha: '123456' } })).body.token
    ?? (await call('/auth/login', { method: 'POST', body: { email: 'boavista@teste.com', senha: '123456' } })).body.token;
  const cliente = (await call('/auth/cadastro', { method: 'POST', body: { nome: 'Edu', email: 'edu@teste.com', senha: '123456' } })).body.token;

  const meus = (await call('/produtora/produtos', { token: produtora })).body;
  assert.deepEqual(meus.map((p) => p.id).sort(), ['l1', 'l2']);
  assert.equal((await call('/produtora/produtos', { token: cliente })).status, 403);

  const base = { name: 'Requeijão de corte', desc: 'Peça de 400 g', category: 'laticinios', price: '27.5', stock: 6, perishable: true };
  assert.equal((await call('/produtora/produtos', { method: 'POST', token: produtora, body: { ...base, price: 0 } })).status, 400);
  assert.equal((await call('/produtora/produtos', { method: 'POST', token: produtora, body: { ...base, stock: 1.5 } })).status, 400);
  assert.equal((await call('/produtora/produtos', { method: 'POST', token: produtora, body: { ...base, category: 'xyz' } })).status, 400);
  assert.equal((await call('/produtora/produtos', { method: 'POST', token: produtora, body: { ...base, bg: 'red' } })).status, 400);

  const novo = await call('/produtora/produtos', { method: 'POST', token: produtora, body: { ...base, maker: 'Outra' } });
  assert.equal(novo.status, 201);
  assert.equal(novo.body.maker, 'Sítio Boa Vista'); // a produtora vem da conta, não do corpo
  assert.equal(novo.body.price, 27.5);
  assert.equal(novo.body.kind, 'cheese');
  assert.equal(novo.body.tag, 'Da roça');
  const id = novo.body.id;
  assert.ok((await call('/produtos?categoria=laticinios')).body.some((p) => p.id === id));

  const editado = await call(`/produtora/produtos/${id}`, { method: 'PUT', token: produtora, body: { price: 30, stock: 2 } });
  assert.equal(editado.body.price, 30);
  assert.equal(editado.body.name, 'Requeijão de corte');

  // não mexe em produto de outra produtora
  assert.equal((await call('/produtora/produtos/h1', { method: 'PUT', token: produtora, body: { price: 1 } })).status, 404);

  // pausado: some da loja e não pode ser comprado
  await call(`/produtora/produtos/${id}`, { method: 'PUT', token: produtora, body: { active: false } });
  assert.ok(!(await call('/produtos')).body.some((p) => p.id === id));
  assert.equal((await call(`/produtos/${id}`)).status, 404);
  const compra = await call('/pedidos', { method: 'POST', token: cliente, body: { itens: [{ id, qtd: 1 }], recebimento: RETIRADA } });
  assert.equal(compra.status, 409);
  assert.equal((await call('/produtora/produtos', { token: produtora })).body.find((p) => p.id === id).active, false);
});

test('foto do produto', async () => {
  const token = (await call('/auth/login', { method: 'POST', body: { email: 'boavista@teste.com', senha: '123456' } })).body.token;
  // PNG de 1x1 pixel
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
  const send = (path, body, type, method = 'PUT') => fetch(base + path, {
    method, body, headers: { Authorization: `Bearer ${token}`, ...(type ? { 'Content-Type': type } : {}) },
  });

  const ok = await send('/produtora/produtos/l1/foto', png, 'image/png');
  assert.equal(ok.status, 200);
  const { photo } = await ok.json();
  assert.match(photo, /^\/api\/uploads\/l1-[0-9a-f]+\.png$/);

  const img = await fetch(`http://localhost:${server.address().port}${photo}`);
  assert.equal(img.status, 200);
  assert.equal(img.headers.get('x-content-type-options'), 'nosniff');
  assert.ok(Buffer.from(await img.arrayBuffer()).equals(png));
  assert.equal((await call('/produtos/l1')).body.photo, photo);

  // tipo declarado certo, conteúdo errado
  assert.equal((await send('/produtora/produtos/l1/foto', Buffer.from('<svg onload=alert(1)>'), 'image/png')).status, 400);
  assert.equal((await send('/produtora/produtos/l1/foto', png, 'image/svg+xml')).status, 415);
  assert.equal((await send('/produtora/produtos/l1/foto', Buffer.alloc(3 * 1024 * 1024, 1), 'image/png')).status, 413);
  assert.equal((await send('/produtora/produtos/h1/foto', png, 'image/png')).status, 404); // não é dela

  // trocar apaga a antiga
  const { photo: nova } = await (await send('/produtora/produtos/l1/foto', png, 'image/png')).json();
  assert.notEqual(nova, photo);
  assert.equal((await fetch(`http://localhost:${server.address().port}${photo}`)).status, 404);

  const removed = await (await send('/produtora/produtos/l1/foto', undefined, undefined, 'DELETE')).json();
  assert.equal(removed.photo, undefined);
});

test('administração: produtoras e cupons', async () => {
  const adm = (await call('/auth/cadastro', { method: 'POST', body: { nome: 'Adm', email: 'adm@teste.com', senha: '123456' } })).body;
  assert.equal(adm.usuario.admin, true);
  const token = adm.token;
  const cliente = (await call('/auth/cadastro', { method: 'POST', body: { nome: 'Gil', email: 'gil@teste.com', senha: '123456' } })).body.token;
  assert.equal((await call('/admin/cupons', { token: cliente })).status, 403);

  // produtora cadastrada pelo site
  const lista = (await call('/admin/produtoras', { token })).body;
  assert.ok(lista.produtoras.some((p) => p.email === 'boavista@teste.com' && p.origem === 'env'));
  assert.ok(lista.nomes.includes('Horta do Zé'));
  assert.equal((await call('/admin/produtoras', { method: 'POST', token, body: { email: 'boavista@teste.com', maker: 'Outra' } })).status, 409);
  assert.equal((await call('/admin/produtoras', { method: 'POST', token, body: { email: 'Horta@Teste.com', maker: 'Horta do Zé' } })).status, 201);
  const horta = (await call('/auth/cadastro', { method: 'POST', body: { nome: 'Zé', email: 'horta@teste.com', senha: '123456' } })).body;
  assert.equal(horta.usuario.role, 'produtora');
  assert.equal((await call('/produtora/produtos', { token: horta.token })).body.length, 2);
  assert.equal((await call(`/admin/produtoras/${encodeURIComponent('boavista@teste.com')}`, { method: 'DELETE', token })).status, 409);
  assert.equal((await call(`/admin/produtoras/${encodeURIComponent('horta@teste.com')}`, { method: 'DELETE', token })).status, 204);
  assert.equal((await call('/auth/eu', { token: horta.token })).body.role, 'cliente');

  // cupons
  assert.equal((await call('/admin/cupons', { method: 'POST', token, body: { codigo: 'a b', tipo: 'percentual', valor: 10 } })).status, 400);
  assert.equal((await call('/admin/cupons', { method: 'POST', token, body: { codigo: 'ROCA', tipo: 'percentual', valor: 95 } })).status, 400);
  assert.equal((await call('/admin/cupons', { method: 'POST', token, body: { codigo: 'roca10', tipo: 'percentual', valor: 10, minimo: 50 } })).status, 201);
  assert.equal((await call('/admin/cupons', { method: 'POST', token, body: { codigo: 'ROCA10', tipo: 'valor', valor: 5 } })).status, 409);
  await call('/admin/cupons', { method: 'POST', token, body: { codigo: 'MENOS500', tipo: 'valor', valor: 500 } });

  assert.equal((await call('/cupons/validar', { method: 'POST', body: { codigo: 'roca10', subtotal: 40 } })).status, 400); // abaixo do mínimo
  const prev = await call('/cupons/validar', { method: 'POST', body: { codigo: ' roca10 ', subtotal: 120 } });
  assert.deepEqual(prev.body, { codigo: 'ROCA10', desconto: 12, descricao: '10% de desconto' });
  assert.equal((await call('/cupons/validar', { method: 'POST', body: { codigo: 'NADA', subtotal: 120 } })).body.erro, 'Cupom inválido ou expirado.');

  const pedido = await call('/pedidos', { method: 'POST', token: cliente, body: { itens: [{ id: 'q2', qtd: 5 }], recebimento: RETIRADA, cupom: 'ROCA10' } });
  assert.equal(pedido.status, 201);
  assert.equal(pedido.body.subtotal, 60);
  assert.equal(pedido.body.discount, 6);
  assert.equal(pedido.body.total, 54);
  assert.equal((await call('/admin/cupons', { token })).body.find((c) => c.codigo === 'ROCA10').usos, 1);

  // desconto nunca passa do subtotal
  const grande = await call('/pedidos', { method: 'POST', token: cliente, body: { itens: [{ id: 'q2', qtd: 1 }], recebimento: ENTREGA, enderecoId: 'x', cupom: 'MENOS500' } });
  assert.equal(grande.status, 400); // sem endereço
  const ok = await call('/pedidos', { method: 'POST', token: cliente, body: { itens: [{ id: 'q2', qtd: 1 }], recebimento: RETIRADA, cupom: 'MENOS500' } });
  assert.equal(ok.body.total, 0);

  // pausado não vale mais; cupom inválido não cria pedido
  await call('/admin/cupons/roca10', { method: 'PUT', token, body: { ativo: false } });
  const recusado = await call('/pedidos', { method: 'POST', token: cliente, body: { itens: [{ id: 'q2', qtd: 1 }], recebimento: RETIRADA, cupom: 'ROCA10' } });
  assert.equal(recusado.status, 400);
  assert.equal((await call('/admin/cupons/MENOS500', { method: 'DELETE', token })).status, 204);
});

test('pagamento registrado pela produtora, com desconto dividido', async () => {
  const adm = (await call('/auth/login', { method: 'POST', body: { email: 'adm@teste.com', senha: '123456' } })).body.token;
  await call('/admin/cupons', { method: 'POST', token: adm, body: { codigo: 'DEZREAIS', tipo: 'valor', valor: 10 } });
  const produtora = (await call('/auth/login', { method: 'POST', body: { email: 'boavista@teste.com', senha: '123456' } })).body.token;
  const cliente = (await call('/auth/cadastro', { method: 'POST', body: { nome: 'Iara', email: 'iara@teste.com', senha: '123456' } })).body.token;

  // queijo 38 (Boa Vista) + morangos 12 (Horta) = 50; R$ 10 de desconto → 7,60 e 2,40
  const { body: pedido } = await call('/pedidos', {
    method: 'POST', token: cliente,
    body: { itens: [{ id: 'l1', qtd: 1 }, { id: 'h1', qtd: 1 }], recebimento: RETIRADA, cupom: 'DEZREAIS' },
  });
  assert.equal(pedido.total, 40);
  assert.deepEqual(pedido.porProdutora['Sítio Boa Vista'], { itens: 38, desconto: 7.6, entrega: 0, valor: 30.4, pago: false, em: null });
  assert.deepEqual(pedido.porProdutora['Horta do Zé'], { itens: 12, desconto: 2.4, entrega: 0, valor: 9.6, pago: false, em: null });
  assert.equal(pedido.pago, false);

  const code = encodeURIComponent(pedido.code);
  const visto = (await call('/produtora/pedidos', { token: produtora })).body.find((o) => o.code === pedido.code);
  assert.equal(visto.aReceber, 30.4);
  assert.equal(visto.cupom, 'DEZREAIS');

  assert.equal((await call(`/produtora/pedidos/${code}`, { method: 'PATCH', token: produtora, body: {} })).status, 400);
  assert.equal((await call(`/produtora/pedidos/${code}`, { method: 'PATCH', token: produtora, body: { pago: 'sim' } })).status, 400);
  const pago = await call(`/produtora/pedidos/${code}`, { method: 'PATCH', token: produtora, body: { pago: true } });
  assert.equal(pago.body.pago, true);
  assert.ok(pago.body.pagoEm);
  assert.equal(pago.body.status, 1); // andamento não muda

  const doCliente = (await call('/pedidos', { token: cliente })).body.find((o) => o.code === pedido.code);
  assert.equal(doCliente.porProdutora['Sítio Boa Vista'].pago, true);
  assert.equal(doCliente.porProdutora['Horta do Zé'].pago, false);
  assert.equal(doCliente.pago, false); // falta a Horta
  assert.equal(doCliente.makerPaid, undefined);

  const desfeito = await call(`/produtora/pedidos/${code}`, { method: 'PATCH', token: produtora, body: { pago: false } });
  assert.equal(desfeito.body.pago, false);
});

test('divisão do desconto fecha nos centavos', async () => {
  const { makerShares } = await import('../src/orders.js');
  const order = { discount: 10, items: [
    { maker: 'A', price: 10, qtd: 1 }, { maker: 'B', price: 10, qtd: 1 }, { maker: 'C', price: 10, qtd: 1 },
  ] };
  const shares = Object.values(makerShares(order));
  assert.deepEqual(shares.map((s) => s.desconto), [3.33, 3.33, 3.34]);
  assert.equal(Math.round(shares.reduce((a, s) => a + s.valor, 0) * 100), 2000);
});

test('entrega pela produtora ou retirada em locais', async () => {
  const cliente = (await call('/auth/cadastro', { method: 'POST', body: { nome: 'Jade', email: 'jade@teste.com', senha: '123456' } })).body.token;
  const [end] = (await call('/enderecos', { method: 'POST', token: cliente, body: { rua: 'Rua C, 3', bairro: 'Centro', cidade: 'João Monlevade', uf: 'MG', cep: '35930-000' } })).body;

  const produtoras = (await call('/produtoras')).body;
  const neide = produtoras.find((m) => m.name === 'Ateliê da Neide');
  assert.equal(neide.fazEntrega, false);
  assert.ok(neide.pontos.some((p) => p.tipo === 'casa'));

  const itens = [{ id: 'l2', qtd: 1 }, { id: 'h2', qtd: 1 }]; // Boa Vista (entrega R$ 8) + Horta (só retirada)
  const pedir = (recebimento, extra = {}) => call('/pedidos', { method: 'POST', token: cliente, body: { itens, recebimento, ...extra } });

  assert.equal((await pedir({ 'Sítio Boa Vista': { tipo: 'entrega' } })).body.erro, 'Escolha como receber os itens de Horta do Zé.');
  assert.equal((await pedir({ 'Sítio Boa Vista': { tipo: 'entrega' }, 'Horta do Zé': { tipo: 'entrega' } }, { enderecoId: end.id })).status, 400);
  assert.equal((await pedir({ 'Sítio Boa Vista': { tipo: 'entrega' }, 'Horta do Zé': { tipo: 'retirada', pontoId: 'nao-existe' } }, { enderecoId: end.id })).status, 400);
  assert.equal((await pedir({ 'Sítio Boa Vista': { tipo: 'entrega' }, 'Horta do Zé': { tipo: 'retirada', pontoId: 'pt-casa' } })).body.erro, 'Escolha um endereço para a entrega.');

  const { status, body: pedido } = await pedir(
    { 'Sítio Boa Vista': { tipo: 'entrega' }, 'Horta do Zé': { tipo: 'retirada', pontoId: 'pt-casa' } },
    { enderecoId: end.id },
  );
  assert.equal(status, 201);
  assert.equal(pedido.shipping, 8);
  assert.equal(pedido.total, 22 + 35 + 8);
  assert.equal(pedido.fulfillment['Horta do Zé'].ponto.nome, 'Na horta');
  assert.deepEqual(pedido.porProdutora['Sítio Boa Vista'], { itens: 22, desconto: 0, entrega: 8, valor: 30, pago: false, em: null });
  assert.equal(pedido.porProdutora['Horta do Zé'].valor, 35);

  // só retirada: não pede endereço
  const soRetirada = await call('/pedidos', { method: 'POST', token: cliente, body: { itens: [{ id: 'h1', qtd: 1 }], recebimento: { 'Horta do Zé': { tipo: 'retirada', pontoId: 'pt-casa' } } } });
  assert.equal(soRetirada.status, 201);
  assert.equal(soRetirada.body.address, null);

  // a produtora vê como entregar e quanto cobrar (com a taxa)
  const produtora = (await call('/auth/login', { method: 'POST', body: { email: 'boavista@teste.com', senha: '123456' } })).body.token;
  const visto = (await call('/produtora/pedidos', { token: produtora })).body.find((o) => o.code === pedido.code);
  assert.equal(visto.recebimento.tipo, 'entrega');
  assert.equal(visto.address.rua, 'Rua C, 3');
  assert.equal(visto.taxaEntrega, 8);
  assert.equal(visto.aReceber, 30);
});

test('produtora configura entrega e locais; administração cadastra com entrega', async () => {
  const produtora = (await call('/auth/login', { method: 'POST', body: { email: 'boavista@teste.com', senha: '123456' } })).body.token;
  const atual = (await call('/produtora/perfil', { token: produtora })).body;
  assert.equal(atual.taxaEntrega, 8);

  const put = (body) => call('/produtora/perfil', { method: 'PUT', token: produtora, body });
  assert.equal((await put({ ...atual, pontos: [{ tipo: 'feira', nome: 'X', endereco: 'Rua Y' }] })).status, 400); // feira não é local fixo
  assert.equal((await put({ ...atual, taxaEntrega: 500 })).status, 400);
  assert.equal((await put({ ...atual, pontos: [{ tipo: 'nave', nome: 'X', endereco: 'Y' }] })).status, 400);

  const novo = await put({
    ...atual, taxaEntrega: 9.5,
    pontos: [atual.pontos[0], { tipo: 'outro', nome: 'Banca no Mercado', endereco: 'Mercado Municipal, box 4', quando: 'Sextas, 8h às 14h' }],
  });
  assert.equal(novo.status, 200);
  assert.equal(novo.body.taxaEntrega, 9.5);
  assert.equal(novo.body.pontos[0].id, atual.pontos[0].id); // mantém o id antigo
  assert.match(novo.body.pontos[1].id, /^pt-/);
  assert.ok((await call('/produtoras')).body.find((m) => m.name === 'Sítio Boa Vista').pontos.some((p) => p.nome === 'Banca no Mercado'));
  // sem entrega e sem local fixo vale, porque ela participa das feiras da agenda
  assert.equal((await put({ ...novo.body, fazEntrega: false, pontos: [] })).status, 200);
  await put(novo.body); // volta (com entrega)

  const adm = (await call('/auth/login', { method: 'POST', body: { email: 'adm@teste.com', senha: '123456' } })).body.token;
  assert.equal((await call('/admin/produtoras', { method: 'POST', token: adm, body: { email: 'kika@teste.com', maker: 'Doces da Kika', fazEntrega: true, taxaEntrega: -1 } })).status, 400);
  const criada = await call('/admin/produtoras', { method: 'POST', token: adm, body: { email: 'kika@teste.com', maker: 'Doces da Kika', fazEntrega: true, taxaEntrega: 6, areaEntrega: 'Centro' } });
  assert.equal(criada.status, 201);
  const kika = (await call('/produtoras')).body.find((m) => m.name === 'Doces da Kika');
  assert.deepEqual([kika.fazEntrega, kika.taxaEntrega, kika.areaEntrega], [true, 6, 'Centro']);
  assert.equal((await call('/admin/produtoras', { token: adm })).body.produtoras.find((p) => p.email === 'kika@teste.com').fazEntrega, true);
});

test('agenda de feiras', async () => {
  const feiras = (await call('/feiras')).body;
  assert.ok(feiras.length >= 9);
  assert.ok(feiras.every((f, i) => i === 0 || (feiras[i - 1].data + feiras[i - 1].inicio) <= (f.data + f.inicio))); // em ordem
  assert.equal(feiras[0].podeEditar, false); // sem login
  const produtor = feiras.find((f) => f.nome === 'Feira do Produtor');
  assert.ok(produtor.produtoras.includes('Horta do Zé'));

  const adm = (await call('/auth/login', { method: 'POST', body: { email: 'adm@teste.com', senha: '123456' } })).body.token;
  const boavista = (await call('/auth/login', { method: 'POST', body: { email: 'boavista@teste.com', senha: '123456' } })).body.token;
  const cliente = (await call('/auth/cadastro', { method: 'POST', body: { nome: 'Lia', email: 'lia@teste.com', senha: '123456' } })).body.token;

  const amanha = new Date(); amanha.setDate(amanha.getDate() + 1);
  const data = amanha.toLocaleDateString('sv-SE');
  const base = { nome: 'Feira da Lua', tipo: 'feira', endereco: 'Praça da Lua', data, inicio: '18:00', fim: '22:00', descricao: '' };
  assert.equal((await call('/feiras', { method: 'POST', token: cliente, body: base })).status, 403);
  assert.equal((await call('/feiras', { method: 'POST', token: boavista, body: { ...base, data: '2020-01-01' } })).status, 400);
  assert.equal((await call('/feiras', { method: 'POST', token: boavista, body: { ...base, fim: '17:00' } })).status, 400);
  assert.equal((await call('/feiras', { method: 'POST', token: boavista, body: { ...base, tipo: 'show' } })).status, 400);

  const criada = await call('/feiras', { method: 'POST', token: boavista, body: base });
  assert.equal(criada.status, 201);
  assert.deepEqual(criada.body.produtoras, ['Sítio Boa Vista']); // quem cadastra participa
  assert.equal(criada.body.podeEditar, true);
  const id = criada.body.id;

  // outra produtora não edita a feira dela; a administração edita
  const horta = (await call('/auth/cadastro', { method: 'POST', body: { nome: 'Zé', email: 'horta2@teste.com', senha: '123456' } })).body.token;
  await call('/admin/produtoras', { method: 'POST', token: adm, body: { email: 'horta2@teste.com', maker: 'Horta do Zé' } });
  assert.equal((await call(`/feiras/${id}`, { method: 'PUT', token: horta, body: { ...base, nome: 'Outra' } })).status, 403);
  assert.equal((await call(`/feiras/${id}`, { method: 'PUT', token: adm, body: { ...base, nome: 'Feira da Lua Cheia' } })).body.nome, 'Feira da Lua Cheia');

  // participar
  const entrou = await call(`/feiras/${id}/participar`, { method: 'POST', token: horta, body: { vou: true } });
  assert.deepEqual(entrou.body.produtoras, ['Sítio Boa Vista', 'Horta do Zé']);
  assert.equal((await call(`/feiras/${id}/participar`, { method: 'POST', token: cliente, body: { vou: true } })).status, 403);

  // retirar na feira
  const pedir = (feiraId) => call('/pedidos', { method: 'POST', token: cliente, body: { itens: [{ id: 'h2', qtd: 1 }], recebimento: { 'Horta do Zé': { tipo: 'feira', feiraId } } } });
  const ok = await pedir(id);
  assert.equal(ok.status, 201);
  assert.equal(ok.body.fulfillment['Horta do Zé'].feira.nome, 'Feira da Lua Cheia');
  assert.equal(ok.body.fulfillment['Horta do Zé'].feira.data, data);
  assert.equal(ok.body.address, null);
  const natal = feiras.find((f) => f.id === 'fe-natal'); // a Horta não vai
  assert.equal((await pedir(natal.id)).status, 400);

  await call(`/feiras/${id}/participar`, { method: 'POST', token: horta, body: { vou: false } });
  assert.equal((await pedir(id)).status, 400); // saiu da feira

  // sem entrega, sem local fixo e sem feira: não pode
  await call('/admin/produtoras', { method: 'POST', token: adm, body: { email: 'novata@teste.com', maker: 'Novata' } });
  const novata = (await call('/auth/cadastro', { method: 'POST', body: { nome: 'Nô', email: 'novata@teste.com', senha: '123456' } })).body.token;
  assert.equal((await call('/produtora/perfil', { method: 'PUT', token: novata, body: { nota: '', fazEntrega: false, pontos: [] } })).status, 400);

  assert.equal((await call(`/feiras/${id}`, { method: 'DELETE', token: boavista })).status, 204);
  assert.equal(ok.body.fulfillment['Horta do Zé'].feira.id, id); // o pedido guardou a cópia
});
