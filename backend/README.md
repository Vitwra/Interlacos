# Interlaços — backend

API em Node.js + Express. Os dados ficam em `data/db.json` (criado sozinho na
primeira execução, fora do git).

## Rodar

```bash
cd backend
npm install
npm run dev      # http://localhost:3001/api (reinicia ao salvar)
npm test         # testes da API
```

Configuração opcional: copie `.env.example` para `.env`.

Com o front rodando (`npm run dev` em `frontend/`), as chamadas para `/api`
são repassadas para cá pelo proxy do Vite.

## Rotas

| Método | Rota                     | Login | O que faz                                        |
|--------|--------------------------|:-----:|--------------------------------------------------|
| GET    | `/api/saude`             |       | Verifica se a API está no ar                     |
| GET    | `/api/categorias`        |       | Lista as categorias                              |
| GET    | `/api/produtos`          |       | Lista produtos (`?categoria=laticinios&busca=queijo`) |
| GET    | `/api/produtos/:id`      |       | Um produto                                       |
| POST   | `/api/auth/cadastro`     |       | `{ nome, email, senha }` → `{ token, usuario }`  |
| POST   | `/api/auth/login`        |       | `{ email, senha }` → `{ token, usuario }`        |
| POST   | `/api/auth/sair`         |  ✓    | Encerra a sessão                                 |
| GET    | `/api/auth/eu`           |  ✓    | Dados de quem está logado                        |
| PATCH  | `/api/auth/eu`           |  ✓    | `{ nome?, telefone? }`                           |
| GET    | `/api/pedidos`           |  ✓    | Pedidos do usuário                               |
| GET    | `/api/pedidos/:codigo`   |  ✓    | Um pedido                                        |
| POST   | `/api/pedidos`           |  ✓    | `{ itens: [{ id, qtd }], entrega: "entrega" \| "retirada" }` |

Rotas com login esperam o cabeçalho `Authorization: Bearer <token>`.
Erros voltam como `{ "erro": "mensagem" }`.

## Estrutura

```
src/
  server.js        sobe o servidor
  app.js           monta o Express (rotas, CORS, erros)
  db.js            leitura e gravação do data/db.json
  auth.js          senhas (scrypt), sessões e o middleware de login
  data/seed.js     produtos, categorias, produtoras e frete iniciais
  routes/          produtos, auth, pedidos
test/api.test.js   testes com node:test
```

Os preços do pedido são calculados no servidor; o que vier do navegador é ignorado.
