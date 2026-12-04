import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';

let server;
let base;

before(async () => {
  server = createApp().listen(0); // banco em memória, porta livre
  await new Promise((r) => server.once('listening', r));
  base = `http://localhost:${server.address().port}/api`;
});
after(() => server.close());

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

  const pedido = await call('/pedidos', {
    method: 'POST', token,
    body: { itens: [{ id: 'b1', qtd: 1 }, { id: 'q1', qtd: 2 }], entrega: 'entrega', total: 1 },
  });
  assert.equal(pedido.status, 201);
  assert.equal(pedido.body.subtotal, 128);
  assert.equal(pedido.body.total, 136); // ignora o "total" enviado pelo navegador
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
  assert.equal((await call('/pedidos', { method: 'POST', token, body: { itens: [], entrega: 'entrega' } })).status, 400);
  assert.equal((await call('/pedidos', { method: 'POST', token, body: { itens: [{ id: 'b1', qtd: 1 }], entrega: 'drone' } })).status, 400);
  assert.equal((await call('/pedidos', { method: 'POST', token, body: { itens: [{ id: 'b1', qtd: 0 }], entrega: 'entrega' } })).status, 400);
  assert.equal((await call('/pedidos', { method: 'POST', token, body: { itens: [{ id: 'b2', qtd: 50 }], entrega: 'entrega' } })).status, 409);
});
