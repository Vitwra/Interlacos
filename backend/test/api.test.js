import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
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
  server = createApp({ produtoras: { 'boavista@teste.com': 'Sítio Boa Vista' }, admins: ['adm@teste.com'], uploadsDir, signupsPerHour: 1000 }).listen(0); // banco em memória, porta livre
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
      'x-auth-mode': 'bearer', // cliente de API: recebe o token no corpo (o site usa o cookie)
      ...(body ? { 'content-type': 'application/json' } : {}),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
};

/** A produtora avança o pedido uma etapa por vez até `to` (o servidor não deixa pular etapas). */
const advance = async (codigo, token, to = 4) => {
  let last;
  for (let st = 2; st <= to; st += 1) {
    last = await call(`/produtora/pedidos/${encodeURIComponent(codigo)}`, { method: 'PATCH', token, body: { status: st } });
  }
  return last;
};

/** A administração libera uma produtora e ela ativa o acesso com o código de convite. */
const liberaProdutora = async (adm, email, maker, token) => {
  const criada = await call('/admin/produtoras', { method: 'POST', token: adm, body: { email, maker } });
  return call('/conta/produtora', { method: 'POST', token, body: { codigo: criada.body.codigo } });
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
  const cad = await call('/auth/cadastro', { method: 'POST', body: { aceite: true, nome: 'Ana', email: 'Ana@Teste.com', senha: '12345678' } });
  assert.equal(cad.status, 201);
  assert.equal(cad.body.usuario.email, 'ana@teste.com');
  assert.equal(cad.body.usuario.passwordHash, undefined);

  const dup = await call('/auth/cadastro', { method: 'POST', body: { aceite: true, nome: 'Ana', email: 'ana@teste.com', senha: '12345678' } });
  assert.equal(dup.status, 409);

  assert.equal((await call('/auth/login', { method: 'POST', body: { email: 'ana@teste.com', senha: 'errada' } })).status, 401);
  const login = await call('/auth/login', { method: 'POST', body: { email: 'ana@teste.com', senha: '12345678' } });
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
  const { body: { token } } = await call('/auth/cadastro', { method: 'POST', body: { aceite: true, nome: 'Bia', email: 'bia@teste.com', senha: '12345678' } });
  assert.equal((await call('/pedidos', { method: 'POST', token, body: { itens: [], recebimento: ENTREGA } })).status, 400);
  assert.equal((await call('/pedidos', { method: 'POST', token, body: { itens: [{ id: 'b1', qtd: 1 }], recebimento: { 'Ateliê Interlaços': { tipo: 'drone' } } } })).status, 400);
  assert.equal((await call('/pedidos', { method: 'POST', token, body: { itens: [{ id: 'b1', qtd: 0 }], recebimento: RETIRADA } })).status, 400);
  assert.equal((await call('/pedidos', { method: 'POST', token, body: { itens: [{ id: 'b2', qtd: 50 }], recebimento: RETIRADA } })).status, 409);
});

test('favoritos e endereços', async () => {
  const { body: { token } } = await call('/auth/cadastro', { method: 'POST', body: { aceite: true, nome: 'Caio', email: 'caio@teste.com', senha: '12345678' } });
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
  const cliente = (await call('/auth/cadastro', { method: 'POST', body: { aceite: true, nome: 'Duda', email: 'duda@teste.com', senha: '12345678' } })).body.token;
  const prod = await call('/auth/cadastro', { method: 'POST', body: { aceite: true, nome: 'Rosa', email: 'BoaVista@teste.com', senha: '12345678' } });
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
  // não pula etapas: de "Recebido" não vai direto para "Entregue"
  assert.equal((await call(`/produtora/pedidos/${code}`, { method: 'PATCH', token: produtora, body: { status: 4 } })).status, 409);
  const atualizado = await advance(pedido.code, produtora);
  assert.equal(atualizado.body.statusLabel, 'Entregue');
  // voltar uma etapa (clique errado) pode; voltar duas, não
  assert.equal((await call(`/produtora/pedidos/${code}`, { method: 'PATCH', token: produtora, body: { status: 2 } })).status, 409);
  assert.equal((await call(`/produtora/pedidos/${code}`, { method: 'PATCH', token: produtora, body: { status: 3 } })).body.status, 3);
  assert.equal((await call(`/produtora/pedidos/${code}`, { method: 'PATCH', token: produtora, body: { status: 4 } })).body.status, 4);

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
  const produtora = (await call('/auth/cadastro', { method: 'POST', body: { aceite: true, nome: 'Rosa', email: 'boavista@teste.com', senha: '12345678' } })).body.token
    ?? (await call('/auth/login', { method: 'POST', body: { email: 'boavista@teste.com', senha: '12345678' } })).body.token;
  const cliente = (await call('/auth/cadastro', { method: 'POST', body: { aceite: true, nome: 'Edu', email: 'edu@teste.com', senha: '12345678' } })).body.token;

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
  const token = (await call('/auth/login', { method: 'POST', body: { email: 'boavista@teste.com', senha: '12345678' } })).body.token;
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
  const adm = (await call('/auth/cadastro', { method: 'POST', body: { aceite: true, nome: 'Adm', email: 'adm@teste.com', senha: '12345678' } })).body;
  assert.equal(adm.usuario.admin, true);
  const token = adm.token;
  const cliente = (await call('/auth/cadastro', { method: 'POST', body: { aceite: true, nome: 'Gil', email: 'gil@teste.com', senha: '12345678' } })).body.token;
  assert.equal((await call('/admin/cupons', { token: cliente })).status, 403);

  // produtora cadastrada pelo site
  const lista = (await call('/admin/produtoras', { token })).body;
  assert.ok(lista.produtoras.some((p) => p.email === 'boavista@teste.com' && p.origem === 'env'));
  assert.ok(lista.nomes.includes('Horta do Zé'));
  assert.equal((await call('/admin/produtoras', { method: 'POST', token, body: { email: 'boavista@teste.com', maker: 'Outra' } })).status, 409);
  const convite = await call('/admin/produtoras', { method: 'POST', token, body: { email: 'Horta@Teste.com', maker: 'Horta do Zé' } });
  assert.equal(convite.status, 201);
  assert.match(convite.body.codigo, /^[A-Z2-9]{4}-[A-Z2-9]{4}$/);
  const horta = (await call('/auth/cadastro', { method: 'POST', body: { aceite: true, nome: 'Zé', email: 'horta@teste.com', senha: '12345678' } })).body;
  assert.equal(horta.usuario.role, 'cliente'); // só e-mail não basta
  assert.equal((await call('/conta/produtora', { method: 'POST', token: horta.token, body: { codigo: convite.body.codigo.toLowerCase() } })).body.role, 'produtora');
  assert.equal((await call('/produtora/produtos', { token: horta.token })).body.length, 2);
  assert.equal((await call(`/admin/produtoras/${encodeURIComponent('boavista@teste.com')}`, { method: 'DELETE', token })).status, 409);
  // a Horta tem pedidos em andamento (de testes anteriores): não perde o acesso
  assert.equal((await call(`/admin/produtoras/${encodeURIComponent('horta@teste.com')}`, { method: 'DELETE', token })).status, 409);
  const tia = (await call('/auth/cadastro', { method: 'POST', body: { aceite: true, nome: 'Tia', email: 'tia@teste.com', senha: '12345678' } })).body;
  assert.equal((await liberaProdutora(token, 'tia@teste.com', 'Doces da Tia', tia.token)).body.role, 'produtora');
  const doce = (await call('/produtora/produtos', { method: 'POST', token: tia.token, body: { name: 'Doce de figo', desc: 'Pote', category: 'quitandas', price: 15, stock: 3 } })).body;
  assert.ok((await call('/produtos')).body.some((p) => p.id === doce.id));
  assert.equal((await call(`/admin/produtoras/${encodeURIComponent('tia@teste.com')}`, { method: 'DELETE', token })).status, 204);
  assert.equal((await call('/auth/eu', { token: tia.token })).body.role, 'cliente');
  // sem ninguém para atender, os produtos dela saem da loja (ficam pausados)
  assert.ok(!(await call('/produtos')).body.some((p) => p.id === doce.id));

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
  const adm = (await call('/auth/login', { method: 'POST', body: { email: 'adm@teste.com', senha: '12345678' } })).body.token;
  await call('/admin/cupons', { method: 'POST', token: adm, body: { codigo: 'DEZREAIS', tipo: 'valor', valor: 10 } });
  const produtora = (await call('/auth/login', { method: 'POST', body: { email: 'boavista@teste.com', senha: '12345678' } })).body.token;
  const cliente = (await call('/auth/cadastro', { method: 'POST', body: { aceite: true, nome: 'Iara', email: 'iara@teste.com', senha: '12345678' } })).body.token;

  // queijo 38 (Boa Vista) + morangos 12 (Horta) = 50; R$ 10 de desconto → 7,60 e 2,40
  const { body: pedido } = await call('/pedidos', {
    method: 'POST', token: cliente,
    body: { itens: [{ id: 'l1', qtd: 1 }, { id: 'h1', qtd: 1 }], recebimento: RETIRADA, cupom: 'DEZREAIS' },
  });
  assert.equal(pedido.total, 40);
  assert.deepEqual(pedido.porProdutora['Sítio Boa Vista'], { itens: 38, desconto: 7.6, entrega: 0, valor: 30.4, pago: false, em: null, cancelado: null, avaliacao: null });
  assert.deepEqual(pedido.porProdutora['Horta do Zé'], { itens: 12, desconto: 2.4, entrega: 0, valor: 9.6, pago: false, em: null, cancelado: null, avaliacao: null });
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
  const cliente = (await call('/auth/cadastro', { method: 'POST', body: { aceite: true, nome: 'Jade', email: 'jade@teste.com', senha: '12345678' } })).body.token;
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
  assert.deepEqual(pedido.porProdutora['Sítio Boa Vista'], { itens: 22, desconto: 0, entrega: 8, valor: 30, pago: false, em: null, cancelado: null, avaliacao: null });
  assert.equal(pedido.porProdutora['Horta do Zé'].valor, 35);

  // só retirada: não pede endereço
  const soRetirada = await call('/pedidos', { method: 'POST', token: cliente, body: { itens: [{ id: 'h1', qtd: 1 }], recebimento: { 'Horta do Zé': { tipo: 'retirada', pontoId: 'pt-casa' } } } });
  assert.equal(soRetirada.status, 201);
  assert.equal(soRetirada.body.address, null);

  // a produtora vê como entregar e quanto cobrar (com a taxa)
  const produtora = (await call('/auth/login', { method: 'POST', body: { email: 'boavista@teste.com', senha: '12345678' } })).body.token;
  const visto = (await call('/produtora/pedidos', { token: produtora })).body.find((o) => o.code === pedido.code);
  assert.equal(visto.recebimento.tipo, 'entrega');
  assert.equal(visto.address.rua, 'Rua C, 3');
  assert.equal(visto.taxaEntrega, 8);
  assert.equal(visto.aReceber, 30);
});

test('produtora configura entrega e locais; administração cadastra com entrega', async () => {
  const produtora = (await call('/auth/login', { method: 'POST', body: { email: 'boavista@teste.com', senha: '12345678' } })).body.token;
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

  const adm = (await call('/auth/login', { method: 'POST', body: { email: 'adm@teste.com', senha: '12345678' } })).body.token;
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

  const adm = (await call('/auth/login', { method: 'POST', body: { email: 'adm@teste.com', senha: '12345678' } })).body.token;
  const boavista = (await call('/auth/login', { method: 'POST', body: { email: 'boavista@teste.com', senha: '12345678' } })).body.token;
  const cliente = (await call('/auth/cadastro', { method: 'POST', body: { aceite: true, nome: 'Lia', email: 'lia@teste.com', senha: '12345678' } })).body.token;

  const amanha = new Date(); amanha.setDate(amanha.getDate() + 2); // 24 h de antecedência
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
  const horta = (await call('/auth/cadastro', { method: 'POST', body: { aceite: true, nome: 'Zé', email: 'horta2@teste.com', senha: '12345678' } })).body.token;
  await liberaProdutora(adm, 'horta2@teste.com', 'Horta do Zé', horta);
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

  // mudar o horário da feira atualiza o pedido que vai ser retirado nela
  await call(`/feiras/${id}`, { method: 'PUT', token: adm, body: { ...base, nome: 'Feira da Lua Cheia', inicio: '19:00', fim: '23:00' } });
  assert.equal((await call(`/pedidos/${encodeURIComponent(ok.body.code)}`, { token: cliente })).body.fulfillment['Horta do Zé'].feira.inicio, '19:00');

  // com pedido para entregar na feira, não sai dela nem a feira é apagada
  assert.equal((await call(`/feiras/${id}/participar`, { method: 'POST', token: horta, body: { vou: false } })).status, 409);
  assert.equal((await call(`/feiras/${id}`, { method: 'DELETE', token: boavista })).status, 409);
  await call(`/pedidos/${encodeURIComponent(ok.body.code)}/cancelar`, { method: 'POST', token: cliente, body: {} });

  assert.equal((await call(`/feiras/${id}/participar`, { method: 'POST', token: horta, body: { vou: false } })).status, 200);
  assert.equal((await pedir(id)).status, 400); // saiu da feira

  // sem entrega, sem local fixo e sem feira: não pode
  const novata = (await call('/auth/cadastro', { method: 'POST', body: { aceite: true, nome: 'Nô', email: 'novata@teste.com', senha: '12345678' } })).body.token;
  await liberaProdutora(adm, 'novata@teste.com', 'Novata', novata);
  assert.equal((await call('/produtora/perfil', { method: 'PUT', token: novata, body: { nota: '', fazEntrega: false, pontos: [] } })).status, 400);

  assert.equal((await call(`/feiras/${id}`, { method: 'DELETE', token: boavista })).status, 204);
  assert.equal(ok.body.fulfillment['Horta do Zé'].feira.id, id); // o pedido guardou a cópia
});

// ---------- cancelamento, avaliação, atendimento, fórum e conta ----------

const login = async (email) => (await call('/auth/login', { method: 'POST', body: { email, senha: '12345678' } })).body.token;
const novaConta = async (nome, email) => (await call('/auth/cadastro', { method: 'POST', body: { aceite: true, nome, email, senha: '12345678' } })).body.token;
const enc = encodeURIComponent;
// recebimento pelo estado atual (testes anteriores mudam os locais da Boa Vista)
const RECEBER = async () => {
  const [makers, feiras] = await Promise.all([call('/produtoras'), call('/feiras')]);
  return Object.fromEntries(makers.body.map((m) => {
    if (m.pontos[0]) return [m.name, { tipo: 'retirada', pontoId: m.pontos[0].id }];
    const f = feiras.body.find((x) => x.produtoras.includes(m.name));
    return [m.name, f ? { tipo: 'feira', feiraId: f.id } : { tipo: 'entrega' }];
  }));
};

test('cadastro exige aceite e senha de 8; login limita tentativas', async () => {
  const semAceite = await call('/auth/cadastro', { method: 'POST', body: { nome: 'Zé', email: 'ze@teste.com', senha: '12345678' } });
  assert.equal(semAceite.status, 400);
  const curta = await call('/auth/cadastro', { method: 'POST', body: { aceite: true, nome: 'Zé', email: 'ze@teste.com', senha: '1234567' } });
  assert.equal(curta.status, 400);
  await novaConta('Zé', 'ze@teste.com');
  for (let i = 0; i < 5; i += 1) {
    assert.equal((await call('/auth/login', { method: 'POST', body: { email: 'ze@teste.com', senha: 'errada' } })).status, 401);
  }
  // 6ª tentativa bloqueada, mesmo com a senha certa
  assert.equal((await call('/auth/login', { method: 'POST', body: { email: 'ze@teste.com', senha: '12345678' } })).status, 429);
});

test('cliente cancela antes do preparo; produtora recusa com motivo; estoque volta', async () => {
  const cliente = await novaConta('Rui', 'rui@teste.com');
  const boavista = await login('boavista@teste.com');
  const estoque = async (id) => (await call(`/produtos/${id}`)).body.stock;
  const antes = await estoque('h2');

  const pedir = async () => call('/pedidos', { method: 'POST', token: cliente, body: { itens: [{ id: 'h2', qtd: 1 }, { id: 'l2', qtd: 1 }], recebimento: await RECEBER() } });
  const p1 = (await pedir()).body;
  assert.equal(await estoque('h2'), antes - 1);

  // cancela só a parte de uma produtora
  const makerH2 = p1.items.find((i) => i.id === 'h2').maker;
  const parcial = await call(`/pedidos/${enc(p1.code)}/cancelar`, { method: 'POST', token: cliente, body: { produtora: makerH2, motivo: 'Comprei errado' } });
  assert.equal(parcial.status, 200);
  assert.equal(parcial.body.porProdutora[makerH2].cancelado.por, 'cliente');
  assert.equal(await estoque('h2'), antes);
  assert.ok(parcial.body.status >= 1); // a outra parte segue
  assert.equal(parcial.body.aPagar, parcial.body.porProdutora[p1.items.find((i) => i.id === 'l2').maker].valor);

  // produtora já começou: cliente não cancela
  const p2 = (await pedir()).body;
  const makerH4 = p2.items.find((i) => i.id === 'l2').maker;
  const tokenH4 = makerH4 === 'Sítio Boa Vista' ? boavista : null;
  if (tokenH4) {
    await call(`/produtora/pedidos/${enc(p2.code)}`, { method: 'PATCH', token: tokenH4, body: { status: 2 } });
    assert.equal((await call(`/pedidos/${enc(p2.code)}/cancelar`, { method: 'POST', token: cliente, body: { produtora: makerH4 } })).status, 409);
  }

  // produtora recusa: precisa de motivo; pagamento marcado bloqueia
  const p3 = (await call('/pedidos', { method: 'POST', token: cliente, body: { itens: [{ id: 'l2', qtd: 1 }], recebimento: await RECEBER() } })).body;
  const url = `/produtora/pedidos/${enc(p3.code)}`;
  const mk = p3.items[0].maker;
  assert.equal(mk, 'Sítio Boa Vista');
  assert.equal((await call(url, { method: 'PATCH', token: boavista, body: { cancelar: true } })).status, 400);
  await call(url, { method: 'PATCH', token: boavista, body: { pago: true } });
  assert.equal((await call(url, { method: 'PATCH', token: boavista, body: { cancelar: true, motivo: 'Acabou o leite' } })).status, 409);
  await call(url, { method: 'PATCH', token: boavista, body: { pago: false } });
  const recusado = await call(url, { method: 'PATCH', token: boavista, body: { cancelar: true, motivo: 'Acabou o leite' } });
  assert.equal(recusado.body.cancelado.tipo, 'recusado');
  assert.equal(recusado.body.status, 0);
  assert.equal((await call(url, { method: 'PATCH', token: boavista, body: { status: 2 } })).status, 409);
  const visto = (await call(`/pedidos/${enc(p3.code)}`, { token: cliente })).body;
  assert.equal(visto.status, 0);
  assert.equal(visto.porProdutora[mk].cancelado.motivo, 'Acabou o leite');
});

test('avaliação depois da entrega: recado só para a produtora, média pública', async () => {
  const cliente = await novaConta('Lia Souza', 'lia2@teste.com');
  const boavista = await login('boavista@teste.com');
  const p = (await call('/pedidos', { method: 'POST', token: cliente, body: { itens: [{ id: 'l2', qtd: 1 }], recebimento: await RECEBER() } })).body;
  const nota = { produtora: 'Sítio Boa Vista', nota: 5, aspectos: { produto: 5, descricao: 4, atendimento: 5, recebimento: 4 }, recomenda: 10, conselho: 'Mande a receita do pão de queijo junto!' };
  const avaliar = (body) => call(`/pedidos/${enc(p.code)}/avaliacao`, { method: 'PUT', token: cliente, body });
  assert.equal((await avaliar(nota)).status, 409); // ainda não entregue
  await advance(p.code, boavista);
  assert.equal((await avaliar({ ...nota, recomenda: 11 })).status, 400);
  assert.equal((await avaliar({ ...nota, aspectos: { produto: 5 } })).status, 400);
  const ok = await avaliar(nota);
  assert.equal(ok.status, 200);
  assert.equal(ok.body.porProdutora['Sítio Boa Vista'].avaliacao.nota, 5);

  const daProdutora = (await call('/produtora/avaliacoes', { token: boavista })).body;
  assert.equal(daProdutora.resumo.total, 1);
  assert.equal(daProdutora.resumo.nps, 100);
  assert.equal(daProdutora.avaliacoes[0].conselho, nota.conselho);
  assert.equal(daProdutora.avaliacoes[0].cliente, 'Lia');
  assert.equal(daProdutora.avaliacoes[0].userId, undefined);

  const publica = (await call('/produtoras')).body.find((m) => m.name === 'Sítio Boa Vista');
  assert.deepEqual(publica.avaliacao, { total: 1, media: 5 });
  assert.ok(!JSON.stringify(publica).includes('pão de queijo')); // recado não é público
});

test('atendimento: chamado com pedido, produtora vê, equipe responde', async () => {
  const cliente = await novaConta('Gilda', 'gilda@teste.com');
  const outro = await novaConta('Téo', 'teo@teste.com');
  const boavista = await login('boavista@teste.com');
  const adm = await login('adm@teste.com');
  const p = (await call('/pedidos', { method: 'POST', token: cliente, body: { itens: [{ id: 'l2', qtd: 1 }], recebimento: await RECEBER() } })).body;

  assert.equal((await call('/atendimentos', { method: 'POST', token: cliente, body: { tipo: 'xingamento', assunto: 'Oi', mensagem: 'Mensagem longa o bastante' } })).status, 400);
  assert.equal((await call('/atendimentos', { method: 'POST', token: outro, body: { tipo: 'reclamacao', assunto: 'Pedido alheio', mensagem: 'Tentando ver o pedido dos outros', pedido: p.code } })).status, 400);

  const aberto = await call('/atendimentos', { method: 'POST', token: cliente, body: { tipo: 'reclamacao', assunto: 'Queijo veio partido', mensagem: 'O queijo chegou quebrado ao meio.', pedido: p.code } });
  assert.equal(aberto.status, 201);
  const code = aberto.body.code;
  assert.deepEqual(aberto.body.produtoras, ['Sítio Boa Vista']);

  // produtora vê (sem o e-mail de quem abriu) e responde
  const lista = (await call('/atendimentos', { token: boavista })).body;
  assert.ok(lista.some((t) => t.code === code && t.relacao === 'produtora'));
  const visto = (await call(`/atendimentos/${code}`, { token: boavista })).body;
  assert.equal(visto.autor.email, undefined);
  await call(`/atendimentos/${code}/mensagens`, { method: 'POST', token: boavista, body: { texto: 'Desculpe! Troco no sábado.' } });
  // estranho não vê
  assert.equal((await call(`/atendimentos/${code}`, { token: outro })).status, 404);
  // produtora não muda o andamento
  assert.equal((await call(`/atendimentos/${code}`, { method: 'PATCH', token: boavista, body: { status: 'resolvido' } })).status, 403);

  // equipe vê todos, com e-mail; responder coloca em análise
  assert.ok((await call('/atendimentos?todos=1', { token: adm })).body.some((t) => t.code === code));
  const resp = await call(`/atendimentos/${code}/mensagens`, { method: 'POST', token: adm, body: { texto: 'Estamos acompanhando.' } });
  assert.equal(resp.body.status, 'em_analise');
  assert.equal(resp.body.autor.email, 'gilda@teste.com');
  assert.deepEqual(resp.body.mensagens.map((m) => m.autor.tipo), ['cliente', 'produtora', 'equipe']);

  // cliente encerra; se escrever de novo, reabre
  assert.equal((await call(`/atendimentos/${code}`, { method: 'PATCH', token: cliente, body: { status: 'em_analise' } })).status, 403);
  assert.equal((await call(`/atendimentos/${code}`, { method: 'PATCH', token: cliente, body: { status: 'resolvido' } })).body.status, 'resolvido');
  assert.equal((await call(`/atendimentos/${code}/mensagens`, { method: 'POST', token: cliente, body: { texto: 'Ainda não trocaram.' } })).body.status, 'aberto');
});

test('fórum: ler é aberto, escrever pede login, remoção lógica e moderação', async () => {
  const topicos = (await call('/forum/topicos')).body;
  assert.ok(topicos.length >= 3);
  assert.equal(topicos[0].podeRemover, false);
  assert.ok((await call('/forum/topicos?q=queijo')).body.every((t) => /queijo/i.test(t.titulo + t.resumo)));

  const base = { titulo: 'Onde comprar linha?', corpo: 'Alguém sabe onde vende linha de algodão?', categoria: 'duvidas' };
  assert.equal((await call('/forum/topicos', { method: 'POST', body: base })).status, 401);
  const autora = await novaConta('Nina Rocha', 'nina@teste.com');
  const outro = await novaConta('Davi', 'davi@teste.com');
  const adm = await login('adm@teste.com');
  assert.equal((await call('/forum/topicos', { method: 'POST', token: autora, body: { ...base, categoria: 'x' } })).status, 400);
  const t = (await call('/forum/topicos', { method: 'POST', token: autora, body: base })).body;
  assert.equal(t.autor.nome, 'Nina R.');

  const c = (await call(`/forum/topicos/${t.id}/comentarios`, { method: 'POST', token: outro, body: { corpo: 'No armarinho do centro.' } })).body;
  assert.equal((await call(`/forum/topicos/${t.id}/comentarios/${c.id}`, { method: 'DELETE', token: autora })).status, 403);
  assert.equal((await call(`/forum/topicos/${t.id}/comentarios/${c.id}`, { method: 'DELETE', token: adm })).status, 204);
  const detalhe = (await call(`/forum/topicos/${t.id}`)).body;
  assert.deepEqual(Object.keys(detalhe.comentarios[0]).sort(), ['createdAt', 'id', 'removido']); // texto some
  assert.equal(detalhe.respostas, 0);

  assert.equal((await call(`/forum/topicos/${t.id}`, { method: 'DELETE', token: autora })).status, 204);
  assert.equal((await call(`/forum/topicos/${t.id}`)).status, 404);

  // limite: 5 tópicos por hora
  for (let i = 0; i < 4; i += 1) await call('/forum/topicos', { method: 'POST', token: outro, body: { ...base, titulo: `Tópico ${i}` } });
  await call('/forum/topicos', { method: 'POST', token: outro, body: base });
  assert.equal((await call('/forum/topicos', { method: 'POST', token: outro, body: base })).status, 429);
});

test('excluir a conta: pede senha, bloqueia com pedido em andamento e anonimiza', async () => {
  const token = await novaConta('Ivo', 'ivo@teste.com');
  const p = (await call('/pedidos', { method: 'POST', token, body: { itens: [{ id: 'l2', qtd: 1 }], recebimento: await RECEBER() } })).body;
  assert.equal((await call('/auth/eu', { method: 'DELETE', token, body: { senha: 'errada' } })).status, 401);
  assert.equal((await call('/auth/eu', { method: 'DELETE', token, body: { senha: '12345678' } })).status, 409);
  await call(`/pedidos/${enc(p.code)}/cancelar`, { method: 'POST', token, body: {} });
  assert.equal((await call('/auth/eu', { method: 'DELETE', token, body: { senha: '12345678' } })).status, 204);
  assert.equal((await call('/auth/eu', { token })).status, 401);
  assert.equal((await call('/auth/login', { method: 'POST', body: { email: 'ivo@teste.com', senha: '12345678' } })).status, 401);
  const boavista = await login('boavista@teste.com');
  const visto = (await call('/produtora/pedidos', { token: boavista })).body.find((o) => o.code === p.code);
  assert.equal(visto.customer, null);
});

test('reserva do site: esgota, guarda os pedidos e o que sobrar vende na feira', async () => {
  const boavista = await login('boavista@teste.com');
  const cliente = await novaConta('Iara', 'iara.reserva@teste.com');
  const meu = async (id) => (await call('/produtora/produtos', { token: boavista })).body.find((p) => p.id === id);

  // reserva 3 unidades para o site
  const criado = (await call('/produtora/produtos', { method: 'POST', token: boavista, body: { name: 'Doce de leite', category: 'laticinios', price: 18, stock: 3 } })).body;
  assert.equal(criado.stock, 3);
  assert.equal(criado.guardadoPedidos, 0);

  // cliente compra 2: ficam guardadas para ele; sobra 1 no site
  const pedido = (await call('/pedidos', { method: 'POST', token: cliente, body: { itens: [{ id: criado.id, qtd: 2 }], recebimento: await RECEBER() } })).body;
  let p = await meu(criado.id);
  assert.equal(p.stock, 1);
  assert.equal(p.guardadoPedidos, 2);

  // na feira não dá para vender as unidades guardadas
  const feira = (await call('/feiras', { method: 'POST', token: boavista, body: { nome: 'Feira de hoje', tipo: 'feira', endereco: 'Praça', data: new Date().toLocaleDateString('sv-SE'), inicio: '00:00', fim: '23:59', descricao: '' } })).body;
  const vender = (qtd, extra = {}) => call(`/produtora/produtos/${criado.id}/venda-fora`, { method: 'POST', token: boavista, body: { qtd, ...extra } });
  assert.equal((await vender(2, { feiraId: feira.id })).status, 409);
  assert.equal((await vender(0)).status, 400);
  assert.equal((await vender(1, { feiraId: 'nao-existe' })).status, 400);

  // vende a que sobrou: esgota no site
  const venda = await vender(1, { feiraId: feira.id });
  assert.equal(venda.status, 201);
  assert.equal(venda.body.venda.feira.nome, 'Feira de hoje');
  assert.equal(venda.body.produto.stock, 0);
  assert.equal(venda.body.produto.vendidoFora, 1);
  assert.equal((await call(`/produtos/${criado.id}`)).body.stock, 0);
  assert.equal((await call(`/produtos/${criado.id}`)).body.guardadoPedidos, undefined); // resumo é só da produtora
  assert.equal((await vender(1)).status, 409);
  assert.equal((await call('/pedidos', { method: 'POST', token: cliente, body: { itens: [{ id: criado.id, qtd: 1 }], recebimento: await RECEBER() } })).status, 409);

  // só a produtora vê e desfaz
  const vendas = (await call('/produtora/vendas', { token: boavista })).body;
  assert.equal(vendas[0].id, venda.body.venda.id);
  assert.equal((await call(`/produtora/vendas/${venda.body.venda.id}`, { method: 'DELETE', token: cliente })).status, 403);

  // desfazer devolve para o site
  const desfeita = await call(`/produtora/vendas/${venda.body.venda.id}`, { method: 'DELETE', token: boavista });
  assert.equal(desfeita.body.produto.stock, 1);

  // pedido entregue conta como vendido no site
  await advance(pedido.code, boavista);
  p = await meu(criado.id);
  assert.equal(p.guardadoPedidos, 0);
  assert.equal(p.vendidoSite, 2);
});

test('pedido: o mesmo produto em duas linhas soma para conferir o estoque', async () => {
  const cliente = await novaConta('Rui Lopes', 'ruilopes@teste.com');
  const estoque = (await call('/produtos/b2')).body.stock; // Bolsa Tulipa (3)
  const r = await call('/pedidos', { method: 'POST', token: cliente, body: { itens: [{ id: 'b2', qtd: estoque }, { id: 'b2', qtd: 1 }], recebimento: RETIRADA } });
  assert.equal(r.status, 409);
  assert.equal((await call('/produtos/b2')).body.stock, estoque); // nada foi baixado
  const ok = await call('/pedidos', { method: 'POST', token: cliente, body: { itens: [{ id: 'b3', qtd: 1 }, { id: 'b3', qtd: 1 }], recebimento: RETIRADA } });
  assert.equal(ok.status, 201);
  assert.deepEqual(ok.body.items.map((i) => [i.id, i.qtd]), [['b3', 2]]);
});

test('entrega avaliada não volta de etapa; impacto na comunidade soma o que foi entregue', async () => {
  const cliente = await novaConta('Téo Alves', 'teoalves@teste.com');
  const boavista = await login('boavista@teste.com');
  const antes = (await call('/impacto')).body;
  const criado = await call('/pedidos', { method: 'POST', token: cliente, body: { itens: [{ id: 'l2', qtd: 2 }], recebimento: await RECEBER() } });
  assert.equal(criado.status, 201, JSON.stringify(criado.body));
  const p = criado.body;
  await advance(p.code, boavista);
  await call(`/pedidos/${enc(p.code)}/avaliacao`, { method: 'PUT', token: cliente, body: { produtora: 'Sítio Boa Vista', nota: 4, aspectos: { produto: 4, descricao: 4, atendimento: 5, recebimento: 4 }, recomenda: 9 } });
  assert.equal((await call(`/produtora/pedidos/${enc(p.code)}`, { method: 'PATCH', token: boavista, body: { status: 3 } })).status, 409);

  const depois = (await call('/impacto')).body;
  assert.equal(depois.economia.comissao, 0);
  assert.equal(Math.round((depois.economia.valorProdutoras - antes.economia.valorProdutoras) * 100), 4400); // 2 × R$ 22
  assert.equal(depois.alcance.partesEntregues, antes.alcance.partesEntregues + 1);
  assert.equal(depois.recebimento.retirada, antes.recebimento.retirada + 1);
  assert.equal(depois.satisfacao.total, antes.satisfacao.total + 1);
  assert.ok(depois.comunidade.topicos >= 1);
  assert.equal(JSON.stringify(depois).includes('teoalves@teste.com'), false); // nada pessoal
});

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64'); // 1x1
const sendFile = (path, token, buf, type = 'image/png', method = 'PUT') => fetch(base + path, {
  method, headers: { authorization: `Bearer ${token}`, ...(buf ? { 'content-type': type } : {}) }, body: buf,
});

test('perfil público da produtora: história, foto e WhatsApp só com consentimento', async () => {
  const boavista = await login('boavista@teste.com');
  const atual = (await call('/produtora/perfil', { token: boavista })).body;
  const salvar = (extra) => call('/produtora/perfil', { method: 'PUT', token: boavista, body: { ...atual, ...extra } });
  assert.equal((await salvar({ whatsapp: '123' })).status, 400);
  assert.equal((await salvar({ exibirWhatsapp: true, whatsapp: '' })).status, 400);
  const ok = await salvar({ bio: 'Queijo feito com o leite das nossas vacas desde 1990.', whatsapp: '(31) 98811-2040', exibirWhatsapp: false });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.whatsapp, '31988112040'); // a produtora vê o número dela
  let publico = (await call('/produtoras')).body.find((m) => m.name === 'Sítio Boa Vista');
  assert.equal(publico.bio, 'Queijo feito com o leite das nossas vacas desde 1990.');
  assert.equal(publico.whatsapp, null); // sem consentimento, não aparece
  await salvar({ exibirWhatsapp: true, whatsapp: '31988112040' });
  publico = (await call('/produtoras')).body.find((m) => m.name === 'Sítio Boa Vista');
  assert.equal(publico.whatsapp, '31988112040');

  assert.equal((await sendFile('/produtora/perfil/foto', boavista, Buffer.from('nada'))).status, 400);
  const comFoto = await (await sendFile('/produtora/perfil/foto', boavista, PNG)).json();
  assert.match(comFoto.foto, /^\/api\/uploads\/perfil-/);
  assert.equal((await call('/produtoras')).body.find((m) => m.name === 'Sítio Boa Vista').foto, comFoto.foto);
  assert.equal((await (await sendFile('/produtora/perfil/foto', boavista, undefined, undefined, 'DELETE')).json()).foto, null);
});

test('avaliação com foto do produto recebido', async () => {
  const cliente = await novaConta('Nara Lopes', 'nara@teste.com');
  const boavista = await login('boavista@teste.com');
  const p = (await call('/pedidos', { method: 'POST', token: cliente, body: { itens: [{ id: 'l2', qtd: 1 }], recebimento: await RECEBER() } })).body;
  const url = `/pedidos/${enc(p.code)}/avaliacao/foto?produtora=${enc('Sítio Boa Vista')}`;
  assert.equal((await sendFile(url, cliente, PNG)).status, 409); // antes da avaliação
  await advance(p.code, boavista);
  await call(`/pedidos/${enc(p.code)}/avaliacao`, { method: 'PUT', token: cliente, body: { produtora: 'Sítio Boa Vista', nota: 5, aspectos: { produto: 5, descricao: 5, atendimento: 5, recebimento: 5 }, recomenda: 10 } });
  const outro = await novaConta('Ivo', 'ivo@teste.com');
  assert.equal((await sendFile(url, outro, PNG)).status, 404); // pedido de outra pessoa
  const r = await (await sendFile(url, cliente, PNG)).json();
  const foto = r.porProdutora['Sítio Boa Vista'].avaliacao.foto;
  assert.match(foto, /^\/api\/uploads\/av-/);
  // editar a avaliação mantém a foto; a produtora vê a foto junto com o recado
  await call(`/pedidos/${enc(p.code)}/avaliacao`, { method: 'PUT', token: cliente, body: { produtora: 'Sítio Boa Vista', nota: 4, aspectos: { produto: 4, descricao: 5, atendimento: 5, recebimento: 5 }, recomenda: 9 } });
  const vista = (await call('/produtora/avaliacoes', { token: boavista })).body.avaliacoes.find((a) => a.pedido === p.code);
  assert.equal(vista.foto, foto);
  assert.equal(vista.nota, 4);
});

test('retirada em feira pede 24 horas de antecedência', async () => {
  const adm = await login('adm@teste.com');
  const boavista = await login('boavista@teste.com');
  const cliente = await novaConta('Edu Prado', 'eduprado@teste.com');
  const hoje = new Date();
  const daqui2h = new Date(hoje.getTime() + 2 * 3600e3);
  const feira = (await call('/feiras', { method: 'POST', token: boavista, body: {
    nome: 'Feira relâmpago', tipo: 'evento', endereco: 'Praça', data: daqui2h.toLocaleDateString('sv-SE'),
    inicio: `${String(daqui2h.getHours()).padStart(2, '0')}:00`, fim: '23:59',
  } })).body;
  if (!feira.id) return; // perto da meia-noite não há como criar uma feira "daqui a 2 h" no mesmo dia
  assert.equal(feira.aceitaPedidos, false);
  const r = await call('/pedidos', { method: 'POST', token: cliente, body: { itens: [{ id: 'l2', qtd: 1 }], recebimento: { 'Sítio Boa Vista': { tipo: 'feira', feiraId: feira.id } } } });
  assert.equal(r.status, 400);
  assert.match(r.body.erro, /24 horas/);
  await call(`/feiras/${feira.id}`, { method: 'DELETE', token: adm });
});

test('segurança: nomes como __proto__ não contaminam os objetos do servidor', async () => {
  const cliente = await novaConta('Ota Reis', 'ota@teste.com');
  const boavista = await login('boavista@teste.com');
  const p = (await call('/pedidos', { method: 'POST', token: cliente, body: { itens: [{ id: 'l2', qtd: 1 }], recebimento: await RECEBER() } })).body;
  await advance(p.code, boavista);
  await call(`/pedidos/${enc(p.code)}/avaliacao`, { method: 'PUT', token: cliente, body: { produtora: 'Sítio Boa Vista', nota: 5, aspectos: { produto: 5, descricao: 5, atendimento: 5, recebimento: 5 }, recomenda: 10 } });

  // foto "na avaliação" de uma produtora chamada __proto__
  const ataque = await sendFile(`/pedidos/${enc(p.code)}/avaliacao/foto?produtora=__proto__`, cliente, PNG);
  assert.equal(ataque.status, 400);
  assert.equal({}.foto, undefined);
  const del = await call(`/pedidos/${enc(p.code)}/avaliacao/foto?produtora=constructor`, { method: 'DELETE', token: cliente });
  assert.equal(del.status, 404);
  const cancel = await call(`/pedidos/${enc(p.code)}/cancelar`, { method: 'POST', token: cliente, body: { produtora: '__proto__' } });
  assert.equal(cancel.status, 400);

  // listas fixas (assunto do fórum, tipo de chamado) não aceitam nomes herdados de Object
  const topico = await call('/forum/topicos', { method: 'POST', token: cliente, body: { titulo: 'Teste de assunto', corpo: 'Um texto qualquer aqui.', categoria: 'constructor' } });
  assert.equal(topico.status, 400);
  const chamado = await call('/atendimentos', { method: 'POST', token: cliente, body: { tipo: 'toString', assunto: 'Teste', mensagem: 'Mensagem de teste aqui.' } });
  assert.equal(chamado.status, 400);
});

test('segurança: cabeçalhos de proteção e limites de tamanho', async () => {
  const res = await fetch(`${base}/saude`);
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(res.headers.get('x-frame-options'), 'DENY');
  assert.equal(res.headers.get('x-powered-by'), null);

  // senha enorme (gastaria CPU no scrypt) e nome enorme
  const longa = await call('/auth/cadastro', { method: 'POST', body: { aceite: true, nome: 'Zé', email: 'longa@teste.com', senha: 'a'.repeat(5000) } });
  assert.equal(longa.status, 400);
  const nome = await call('/auth/cadastro', { method: 'POST', body: { aceite: true, nome: 'x'.repeat(500), email: 'nome@teste.com', senha: '12345678' } });
  assert.equal(nome.status, 400);
});

test('segurança: no site, a sessão fica num cookie HttpOnly e pedidos de outro site são recusados', async () => {
  const res = await fetch(`${base}/auth/cadastro`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ aceite: true, nome: 'Bia Cookie', email: 'bia.cookie@teste.com', senha: '12345678' }),
  });
  assert.equal(res.status, 201);
  const body = await res.json();
  assert.equal(body.token, undefined); // o token não aparece para o JavaScript da página
  const setCookie = res.headers.get('set-cookie');
  assert.match(setCookie, /sid=/);
  assert.match(setCookie, /HttpOnly/i);
  assert.match(setCookie, /SameSite=Strict/i);
  const cookie = setCookie.split(';')[0];

  const eu = await fetch(`${base}/auth/eu`, { headers: { cookie } });
  assert.equal((await eu.json()).email, 'bia.cookie@teste.com');

  const jsonCookie = (origin) => ({ method: 'PATCH', headers: { cookie, 'content-type': 'application/json', ...(origin ? { origin } : {}) }, body: JSON.stringify({ nome: 'Bia C.' }) });
  assert.equal((await fetch(`${base}/auth/eu`, jsonCookie('https://site-malicioso.example'))).status, 403);
  assert.equal((await fetch(`${base}/auth/eu`, jsonCookie('http://localhost:5173'))).status, 200);

  const sair = await fetch(`${base}/auth/sair`, { method: 'POST', headers: { cookie } });
  assert.equal(sair.status, 204);
  assert.equal((await fetch(`${base}/auth/eu`, { headers: { cookie } })).status, 401);
});

test('sessão por aba: uma conta em cada aba do mesmo navegador', async () => {
  await novaConta('Aba Um', 'aba.um@teste.com');
  await novaConta('Aba Dois', 'aba.dois@teste.com');
  const jar = {}; // os cookies do "navegador", como ele mandaria em todas as abas
  const send = (path, slot, init = {}) => fetch(base + path, {
    ...init,
    headers: { ...init.headers, 'x-session-slot': slot, cookie: Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; ') },
  });
  const keep = (res) => {
    for (const c of res.headers.getSetCookie()) {
      const [pair] = c.split(';');
      const [k, v] = pair.split('=');
      if (v) jar[k] = v; else delete jar[k];
    }
    return res;
  };
  const entrar = async (slot, email) => keep(await send('/auth/login', slot, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, senha: '12345678' }),
  }));
  const quem = async (slot) => {
    const res = await send('/auth/eu', slot);
    return res.ok ? (await res.json()).email : res.status;
  };
  const A = 'a'.repeat(24);
  const B = 'b'.repeat(24);

  assert.equal((await entrar(A, 'aba.um@teste.com')).status, 200);
  assert.equal((await entrar(B, 'aba.dois@teste.com')).status, 200);
  assert.ok(jar[`sid_${A}`] && jar[`sid_${B}`]);
  assert.equal(await quem(A), 'aba.um@teste.com'); // a primeira aba continua na conta dela
  assert.equal(await quem(B), 'aba.dois@teste.com');

  keep(await send('/auth/sair', B, { method: 'POST' })); // sair numa aba não tira a outra
  assert.equal(await quem(B), 401);
  assert.equal(await quem(A), 'aba.um@teste.com');
  assert.equal(await quem('curto'), 401); // identificador fora do formato: vale o cookie "sid", que não existe aqui

  // muitas abas: o navegador guarda no máximo 8 cookies de sessão
  for (let i = 0; i < 10; i++) await entrar(`c${i}`.padEnd(24, 'x'), 'aba.um@teste.com');
  assert.ok(Object.keys(jar).filter((k) => k.startsWith('sid_')).length <= 8);
});

test('segurança: acesso de produtora só com o código de convite, de uso único', async () => {
  const adm = await login('adm@teste.com');
  // alguém cria a conta antes, com o e-mail da produtora
  const intruso = await novaConta('Intruso', 'dona.rosa@teste.com');
  const convite = (await call('/admin/produtoras', { method: 'POST', token: adm, body: { email: 'dona.rosa@teste.com', maker: 'Quintal da Rosa' } })).body;
  assert.equal((await call('/auth/eu', { token: intruso })).body.role, 'cliente');
  // chutar códigos: recusa e trava depois de 5 erros
  for (let i = 0; i < 5; i += 1) {
    assert.equal((await call('/conta/produtora', { method: 'POST', token: intruso, body: { codigo: `AAAA-AAA${i}` } })).status, 400);
  }
  assert.equal((await call('/conta/produtora', { method: 'POST', token: intruso, body: { codigo: convite.codigo } })).status, 429);
  // outra conta, com outro e-mail, não usa o código de ninguém
  const outra = await novaConta('Outra', 'outra.rosa@teste.com');
  assert.equal((await call('/conta/produtora', { method: 'POST', token: outra, body: { codigo: convite.codigo } })).status, 400);
  // a administração gera um código novo (o antigo deixa de valer)
  const novo = (await call(`/admin/produtoras/${enc('dona.rosa@teste.com')}/convite`, { method: 'POST', token: adm })).body;
  assert.notEqual(novo.codigo, convite.codigo);
  const lista = (await call('/admin/produtoras', { token: adm })).body.produtoras.find((p) => p.email === 'dona.rosa@teste.com');
  assert.equal(lista.acesso, 'aguardando');
  assert.equal(lista.convite, undefined); // o hash não sai do servidor
});

test('segurança: o bloqueio por tentativas continua depois de reiniciar o servidor', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'interlacos-limite-'));
  const options = { dbFile: join(dir, 'db.json'), uploadsDir: join(dir, 'uploads') };
  const start = async () => {
    const srv = createApp(options).listen(0);
    await new Promise((r) => srv.once('listening', r));
    return srv;
  };
  const tryLogin = (srv) => fetch(`http://localhost:${srv.address().port}/api/auth/login`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'alvo@teste.com', senha: 'chute123' }),
  }).then((r) => r.status);
  try {
    const primeiro = await start();
    for (let i = 0; i < 5; i += 1) assert.equal(await tryLogin(primeiro), 401);
    assert.equal(await tryLogin(primeiro), 429);
    await new Promise((r) => primeiro.close(r));
    const reiniciado = await start(); // mesmo arquivo de dados
    assert.equal(await tryLogin(reiniciado), 429);
    await new Promise((r) => reiniciado.close(r));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('segurança: o servidor tira a localização e outros metadados das fotos', async () => {
  const boavista = await login('boavista@teste.com');
  const segredo = 'GPS -19.8106,-43.1736 Canon EOS';
  const seg = (marker, payload) => {
    const b = Buffer.from(payload, 'latin1');
    const len = Buffer.alloc(2); len.writeUInt16BE(b.length + 2);
    return Buffer.concat([Buffer.from([0xff, marker]), len, b]);
  };
  // JPEG com APP0 (JFIF), APP1 (Exif com "GPS"), comentário e o início dos pixels
  const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8]), seg(0xe0, 'JFIF '), seg(0xe1, `Exif  ${segredo}`), seg(0xfe, segredo),
    seg(0xda, ' '), Buffer.from([0x12, 0x34, 0xff, 0xd9])]);
  const r = await (await sendFile('/produtora/produtos/l1/foto', boavista, jpeg, 'image/jpeg')).json();
  const salvo = Buffer.from(await (await fetch(`http://localhost:${server.address().port}${r.photo}`)).arrayBuffer());
  assert.ok(!salvo.toString('latin1').includes('GPS'));
  assert.ok(salvo.toString('latin1').includes('JFIF')); // o resto da imagem fica
  assert.ok(salvo.subarray(-4).equals(Buffer.from([0x12, 0x34, 0xff, 0xd9])));

  // PNG com bloco de texto
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    return Buffer.concat([len, Buffer.from(type, 'latin1'), data, Buffer.alloc(4)]);
  };
  const png = Buffer.concat([PNG.subarray(0, 33), chunk('tEXt', Buffer.from(`Location ${segredo}`)), PNG.subarray(33)]);
  const p = await (await sendFile('/produtora/produtos/l1/foto', boavista, png, 'image/png')).json();
  const pngSalvo = Buffer.from(await (await fetch(`http://localhost:${server.address().port}${p.photo}`)).arrayBuffer());
  assert.ok(!pngSalvo.toString('latin1').includes('GPS'));
  assert.ok(pngSalvo.equals(PNG)); // sem o bloco, volta a ser exatamente a imagem original

  // imagem quebrada é recusada
  assert.equal((await sendFile('/produtora/produtos/l1/foto', boavista, Buffer.from([0xff, 0xd8, 0xff, 0xe1, 0xff, 0xff]), 'image/jpeg')).status, 400);
  await call('/produtora/produtos/l1/foto', { method: 'DELETE', token: boavista });
});

test('esqueci minha senha: pedido sem login, código da equipe, uso único e sessões encerradas', async () => {
  const adm = await login('adm@teste.com');
  const antiga = await novaConta('Rosa Lima', 'rosa.lima@teste.com');
  // a resposta é igual com e sem conta (não revela quem está cadastrado)
  const comConta = await call('/auth/recuperar', { method: 'POST', body: { email: 'rosa.lima@teste.com', contato: '31 99999-0000' } });
  const semConta = await call('/auth/recuperar', { method: 'POST', body: { email: 'ninguem@teste.com' } });
  assert.equal(comConta.status, 202);
  assert.deepEqual(comConta.body, semConta.body);

  assert.equal((await call('/admin/recuperacoes', { token: antiga })).status, 403);
  const pedido = (await call('/admin/recuperacoes', { token: adm })).body.find((r) => r.email === 'rosa.lima@teste.com');
  assert.equal(pedido.contato, '31 99999-0000');
  assert.ok(!(await call('/admin/recuperacoes', { token: adm })).body.some((r) => r.email === 'ninguem@teste.com'));
  const { codigo } = (await call(`/admin/recuperacoes/${pedido.id}/codigo`, { method: 'POST', token: adm })).body;
  assert.match(codigo, /^\d{4} \d{4}$/);

  const redefinir = (body) => call('/auth/redefinir', { method: 'POST', body: { email: 'rosa.lima@teste.com', ...body } });
  assert.equal((await redefinir({ codigo: '0000 0000', senha: 'novasenha1' })).status, 400);
  assert.equal((await redefinir({ codigo, senha: 'curta' })).status, 400);
  assert.equal((await redefinir({ codigo, senha: 'novasenha1' })).status, 200);
  assert.equal((await redefinir({ codigo, senha: 'outrasenha' })).status, 400); // uso único
  assert.equal((await call('/auth/eu', { token: antiga })).status, 401); // a sessão antiga caiu
  assert.equal((await call('/auth/login', { method: 'POST', body: { email: 'rosa.lima@teste.com', senha: 'novasenha1' } })).status, 200);
  assert.ok(!(await call('/admin/recuperacoes', { token: adm })).body.some((r) => r.email === 'rosa.lima@teste.com'));
});

test('excluir conta de produtora: o acesso sai junto, os produtos saem da loja e nada pessoal fica no banco', async () => {
  const adm = await login('adm@teste.com');
  const lena = await novaConta('Lena Duarte', 'lena@teste.com');
  assert.equal((await liberaProdutora(adm, 'lena@teste.com', 'Queijos da Lena', lena)).body.role, 'produtora');
  await call('/produtora/perfil', { method: 'PUT', token: lena, body: { nota: '', fazEntrega: true, taxaEntrega: 0, areaEntrega: 'Centro', pontos: [] } });
  const queijo = (await call('/produtora/produtos', { method: 'POST', token: lena, body: { name: 'Queijo minas', category: 'laticinios', price: 30, stock: 3 } })).body;

  // com pedido em andamento, não exclui
  const cliente = await novaConta('Caio', 'caio.lena@teste.com');
  await call('/enderecos', { method: 'POST', token: cliente, body: { rua: 'Rua 1, 2', bairro: 'Centro', cidade: 'João Monlevade', uf: 'MG', cep: '35930000' } });
  const endereco = (await call('/enderecos', { token: cliente })).body[0].id;
  const pedido = (await call('/pedidos', { method: 'POST', token: cliente, body: { itens: [{ id: queijo.id, qtd: 1 }], recebimento: { 'Queijos da Lena': { tipo: 'entrega' } }, enderecoId: endereco } })).body;
  assert.equal((await call('/auth/eu', { method: 'DELETE', token: lena, body: { senha: '12345678' } })).status, 409);
  await call(`/produtora/pedidos/${enc(pedido.code)}`, { method: 'PATCH', token: lena, body: { cancelar: true, motivo: 'Teste' } });

  // tentativa de login errada grava o limite; não pode deixar o e-mail no banco
  await call('/auth/login', { method: 'POST', body: { email: 'lena@teste.com', senha: 'errada' } });
  assert.equal((await call('/auth/eu', { method: 'DELETE', token: lena, body: { senha: '12345678' } })).status, 204);
  assert.ok(!(await call('/produtos')).body.some((p) => p.maker === 'Queijos da Lena'));
  const nova = await novaConta('Outra Lena', 'lena@teste.com');
  assert.equal((await call('/auth/eu', { token: nova })).body.role, 'cliente'); // precisa de convite novo
  await call('/auth/eu', { method: 'DELETE', token: nova, body: { senha: '12345678' } });
});

test('segurança: limites gravados guardam só o hash da chave e descartam o que venceu', async () => {
  const { createLimiter } = await import('../src/limits.js');
  const saved = [];
  const fakeDb = { data: { limits: { teste: { antiga: [Date.now() - 10 * 60_000] } } }, save: () => saved.push(JSON.stringify(fakeDb.data.limits)) };
  const limiter = createLimiter({ db: fakeDb, name: 'teste', max: 2, windowMs: 60_000, message: 'x' });
  limiter.hit('pessoa@teste.com');
  assert.ok(!saved.at(-1).includes('pessoa@teste.com'));
  assert.ok(!saved.at(-1).includes('antiga')); // vencida: saiu
  limiter.hit('pessoa@teste.com');
  assert.throws(() => limiter.check('pessoa@teste.com'), /x/);
});

test('produção: o mesmo servidor entrega o site (com CSP própria) e a API', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'interlacos-site-'));
  mkdirSync(join(dir, 'assets'));
  writeFileSync(join(dir, 'index.html'), '<!doctype html><div id="root"></div>');
  writeFileSync(join(dir, 'assets', 'app-123.js'), 'console.log(1)');
  const srv = createApp({ siteDir: dir }).listen(0);
  await new Promise((r) => srv.once('listening', r));
  const url = `http://localhost:${srv.address().port}`;
  try {
    const page = await fetch(`${url}/perfil?aba=dados`); // rota do React Router
    assert.equal(page.status, 200);
    assert.match(await page.text(), /id="root"/);
    assert.match(page.headers.get('content-security-policy'), /script-src 'self'/);
    const asset = await fetch(`${url}/assets/app-123.js`);
    assert.match(asset.headers.get('cache-control'), /immutable/);
    assert.equal((await fetch(`${url}/assets/nao-existe.js`)).status, 404);
    const api = await fetch(`${url}/api/rota-que-nao-existe`);
    assert.equal(api.status, 404);
    assert.match(api.headers.get('content-type'), /json/);
    assert.equal((await fetch(`${url}/api/saude`)).headers.get('content-security-policy'), "default-src 'none'; frame-ancestors 'none'");
  } finally {
    await new Promise((r) => srv.close(r));
    rmSync(dir, { recursive: true, force: true });
  }
});
