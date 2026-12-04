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
| GET    | `/api/produtoras`        |       | Como cada produtora entrega: `fazEntrega`, `taxaEntrega`, `areaEntrega`, `pontos` (locais fixos) |
| GET    | `/api/feiras`            |       | Próximas feiras e eventos (`?anteriores=1` inclui as passadas); com login, diz `podeEditar` |
| POST   | `/api/feiras`            | produtora/admin | `{ nome, tipo: feira\|evento\|encontro, endereco, data: AAAA-MM-DD, inicio, fim, descricao? }` |
| PUT/DELETE | `/api/feiras/:id`    | quem cadastrou/admin | Edita / apaga |
| POST   | `/api/feiras/:id/participar` | produtora | `{ vou: true \| false }` |
| GET    | `/api/produtos`          |       | Lista produtos (`?categoria=laticinios&busca=queijo`) |
| GET    | `/api/produtos/:id`      |       | Um produto                                       |
| POST   | `/api/auth/cadastro`     |       | `{ nome, email, senha (8+), aceite: true }` → `{ token, usuario }` |
| POST   | `/api/auth/login`        |       | `{ email, senha }` → `{ token, usuario }` (5 erros por e-mail em 15 min → 429) |
| POST   | `/api/auth/sair`         |  ✓    | Encerra a sessão                                 |
| GET    | `/api/auth/eu`           |  ✓    | Dados de quem está logado                        |
| PATCH  | `/api/auth/eu`           |  ✓    | `{ nome?, telefone? }`                           |
| DELETE | `/api/auth/eu`           |  ✓    | `{ senha }` → exclui a conta e anonimiza os pedidos (LGPD) |
| GET    | `/api/pedidos`           |  ✓    | Pedidos do usuário                               |
| GET    | `/api/pedidos/:codigo`   |  ✓    | Um pedido                                        |
| POST   | `/api/pedidos/:codigo/cancelar` | ✓ | `{ produtora?, motivo? }`: só enquanto a parte está "Recebido"; devolve o estoque |
| PUT    | `/api/pedidos/:codigo/avaliacao` | ✓ | `{ produtora, nota, aspectos: { produto, descricao, atendimento, recebimento }, recomenda: 0..10, conselho? }`, depois da entrega |
| POST   | `/api/pedidos`           |  ✓    | `{ itens: [{ id, qtd }], recebimento: { "<produtora>": { tipo: "entrega" } \| { tipo: "retirada", pontoId } \| { tipo: "feira", feiraId } }, enderecoId?, cupom? }` |
| GET    | `/api/favoritos`         |  ✓    | Ids dos produtos favoritos                       |
| PUT    | `/api/favoritos/:id`     |  ✓    | Favorita um produto                              |
| DELETE | `/api/favoritos/:id`     |  ✓    | Desfavorita                                      |
| GET    | `/api/enderecos`         |  ✓    | Endereços do usuário                             |
| POST   | `/api/enderecos`         |  ✓    | `{ apelido?, rua, complemento?, bairro, cidade, uf, cep, principal? }` |
| PUT    | `/api/enderecos/:id`     |  ✓    | Altera um endereço (mesmos campos)               |
| POST   | `/api/enderecos/:id/principal` | ✓ | Torna o endereço principal                      |
| DELETE | `/api/enderecos/:id`     |  ✓    | Remove                                           |
| GET    | `/api/produtora/pedidos` | produtora | Pedidos com itens da produtora              |
| PATCH  | `/api/produtora/pedidos/:codigo` | produtora | `{ status?: 1..4, pago?: true \| false }` ou `{ cancelar: true, motivo }` (código com `encodeURIComponent`, ex.: `%231001`) |
| GET    | `/api/produtora/avaliacoes` | produtora | Médias, índice de recomendação e recados dos clientes |
| GET/PUT | `/api/produtora/perfil` | produtora | `{ nota, fazEntrega, taxaEntrega, areaEntrega, pontos: [{ id?, tipo, nome, endereco, quando }] }` |
| GET    | `/api/produtora/produtos` | produtora | Produtos dela, inclusive pausados, com `guardadoPedidos`, `vendidoSite` e `vendidoFora` |
| POST   | `/api/produtora/produtos` | produtora | `{ name, desc, category, price, stock, perishable?, kind?, bg?, active? }` |
| PUT    | `/api/produtora/produtos/:id` | produtora | Troca só os campos enviados (ex.: `{ stock: 0 }`, `{ active: false }`) |
| PUT    | `/api/produtora/produtos/:id/foto` | produtora | Corpo = o arquivo (`Content-Type: image/jpeg`, `png` ou `webp`, até 2 MB) |
| DELETE | `/api/produtora/produtos/:id/foto` | produtora | Tira a foto (volta o desenho)                 |
| POST   | `/api/produtora/produtos/:id/venda-fora` | produtora | `{ qtd, feiraId? }`: vendeu fora do site; baixa a reserva do site |
| GET    | `/api/produtora/vendas` | produtora | Vendas registradas fora do site |
| DELETE | `/api/produtora/vendas/:id` | produtora | Desfaz o registro e devolve as unidades ao site |
| GET    | `/api/uploads/:arquivo`  |       | As fotos enviadas                                |
| POST   | `/api/cupons/validar`    |       | `{ codigo, subtotal }` → `{ codigo, desconto, descricao }` (prévia) |
| GET/POST | `/api/admin/produtoras` | admin | Lista / dá acesso de produtora `{ email, maker, fazEntrega?, taxaEntrega?, areaEntrega? }` |
| DELETE | `/api/admin/produtoras/:email` | admin | Tira o acesso (só as cadastradas pelo site)   |
| GET/POST | `/api/admin/cupons`    | admin | Lista / cria `{ codigo, tipo: "percentual" \| "valor", valor, minimo? }` |
| PUT/DELETE | `/api/admin/cupons/:codigo` | admin | Altera (ex.: `{ ativo: false }`) / apaga   |
| GET    | `/api/atendimentos`      |  ✓    | Meus chamados e os que citam pedidos meus (produtora); `?todos=1` para a equipe |
| POST   | `/api/atendimentos`      |  ✓    | `{ tipo: duvida\|reclamacao\|sugestao, assunto, mensagem, pedido?, produtora? }` |
| GET    | `/api/atendimentos/:code` |  ✓   | Conversa (quem abriu, equipe e produtoras do pedido) |
| POST   | `/api/atendimentos/:code/mensagens` | ✓ | `{ texto }` |
| PATCH  | `/api/atendimentos/:code` |  ✓   | `{ status: aberto\|em_analise\|resolvido }` (equipe; quem abriu só encerra/reabre) |
| GET    | `/api/forum/categorias`  |       | Assuntos do fórum                                |
| GET    | `/api/forum/topicos`     |       | `?categoria=&q=&produtora=`                      |
| GET    | `/api/forum/topicos/:id` |       | Tópico com comentários (removidos aparecem sem texto) |
| POST   | `/api/forum/topicos`     |  ✓    | `{ titulo, corpo, categoria, produtora? }` (5 por hora) |
| POST   | `/api/forum/topicos/:id/comentarios` | ✓ | `{ corpo }` (30 por hora)                  |
| DELETE | `/api/forum/topicos/:id[/comentarios/:cid]` | ✓ | Remoção lógica: autor ou administração |

As rotas de endereço devolvem a lista inteira atualizada. `GET /api/auth/eu` também
traz `favorites`, `addresses`, `role` (`cliente` ou `produtora`) e `maker`.

Rotas com login esperam o cabeçalho `Authorization: Bearer <token>`.
Erros voltam como `{ "erro": "mensagem" }`.

## Administração

`ADMINS` no `.env` lista os e-mails da administração (separados por vírgula). Quem
entra com um deles ganha o link "Administração" no perfil (`/admin`), onde:

- dá e tira acesso de produtora pelo site (sem mexer no `.env`);
- cria, pausa e apaga cupons. O pedido aceita `cupom` e recalcula o desconto no
  servidor; a prévia do carrinho não vale sozinha.

## Entrega e retirada

Cada produtora tem três formas de o cliente receber:

- **Locais fixos** (`pontos`): a casa dela (`casa`) ou outro lugar que ela prefira
  (`outro`), sempre disponíveis, com horário a combinar.
- **Feiras e eventos** (`fairs.js`): agenda com data e horário. A produtora só marca
  "vou participar"; a feira vira opção de retirada naquela data e some quando passa.
  Produtoras e a administração cadastram feiras; quem cadastra já participa.
- **Entrega**: se ela faz, com taxa e área atendida.

Precisa ter pelo menos uma das três. A administração já pode marcar a entrega ao
cadastrar a produtora; o resto a própria produtora define na aba "Entrega e retirada".
Bancos antigos são ajustados ao abrir: locais do tipo feira/evento viram a agenda.

No pedido, o cliente escolhe por produtora: entrega (paga a taxa a ela), um local
fixo ou uma feira. O pedido guarda uma cópia da escolha (`fulfillment`), então
mudar os locais depois não altera pedidos antigos. Endereço só é pedido se alguma
produtora for entregar.

## Reserva do site e venda na feira

`stock` é a quantidade que a produtora **reserva para vender no site**. Com 0, a loja mostra
“Esgotado no site” (e, se ela vai a uma feira, onde procurar). Cada pedido tira as unidades da
reserva e elas ficam guardadas para o cliente (`guardadoPedidos`); cancelar ou recusar devolve.
O que sobrou na reserva pode ser vendido na feira: a produtora registra em
`POST /api/produtora/produtos/:id/venda-fora` e a reserva diminui, para a loja não vender a mesma
peça. Não dá para registrar mais do que sobrou (409), então as unidades dos pedidos ficam protegidas.
A feira, se informada, precisa ser de hoje ou dos últimos 7 dias e ter a produtora participando.

## Pedido: cancelar e recusar

Andamento por produtora: 1 Recebido → 2 Em preparo → 3 A caminho/Pronto para retirada → 4 Entregue, ou 0 Cancelado.

- O cliente cancela a parte de uma produtora (ou o pedido todo) só enquanto ela está em "Recebido".
- A produtora recusa (em "Recebido") ou cancela (em preparo ou a caminho) sempre com motivo, que o cliente vê.
  Se ela marcou o pagamento, precisa devolver e desfazer antes.
- Cancelar devolve o estoque. A parte cancelada sai do "a pagar" do cliente.

## Avaliação, atendimento e fórum

- **Avaliação**: depois da entrega, o cliente dá nota geral e por aspecto (1 a 5), diz de 0 a 10 se
  recomendaria e pode deixar um recado. A média vai para `GET /api/produtoras` (`avaliacao`); o recado e o
  índice de recomendação (NPS) só a produtora vê.
- **Atendimento**: chamados com conversa. Se citar um pedido, as produtoras dele também veem e respondem
  (sem o e-mail do cliente). A equipe responde e muda o andamento.
- **Fórum**: ler é aberto; escrever pede login. Nome público abreviado ("Ana T."). Remover é lógico.
- **Limites**: login (5 erros por e-mail, 30 por IP em 15 min), chamados (10 por dia), mensagens (40 por hora),
  tópicos (5 por hora) e comentários (30 por hora). Ficam em memória.

## Pagamento

Não passa pelo site: o cliente paga cada produtora no encontro semanal ou na entrega.
Cada pedido mostra quanto pagar a cada uma (`porProdutora`). O desconto do cupom é
dividido na proporção do valor dos itens de cada produtora (em centavos; a sobra do
arredondamento fica com a última). A taxa de entrega entra no valor da produtora que
entrega.
A produtora registra o recebimento com `PATCH /api/produtora/pedidos/:codigo { pago: true }`
(e pode desfazer com `false`); o pedido fica "Pago" quando todas registraram.

## Contas de produtora

Além das cadastradas pela administração, dá para fixar produtoras no `.env`
(essas não podem ser removidas pelo site). Defina quais e-mails são de produtora e de qual produtora (o nome igual ao
dos produtos):

```
PRODUTORAS=boavista@exemplo.test:Sítio Boa Vista;horta@exemplo.test:Horta do Zé
```

A pessoa cria a conta normalmente no site com esse e-mail e ganha o link
"Área da produtora" no perfil. Lá ela vê só os itens dela em cada pedido, o contato
de quem comprou e muda o andamento (Recebido → Em preparo → A caminho → Entregue).
Na aba "Meus produtos" ela cadastra produtos, muda preço e estoque e pausa o que
não está vendendo (produto pausado some da loja e não pode ser comprado; os pedidos
antigos continuam com ele). Não há exclusão: pausar é o jeito de tirar da loja.

As fotos ficam em `data/uploads/` (fora do git). O servidor confere os primeiros bytes
do arquivo, e não só o tipo informado, e aceita só JPG, PNG e WebP. O site reduz a
foto para no máximo 1200 px e WebP antes de enviar, o que também descarta os dados
da câmera, como a localização.
Cada produtora tem o próprio andamento; para o cliente, o pedido anda no ritmo da
produtora mais atrasada. Reinicie o servidor depois de mudar o `.env`.

## Estrutura

```
src/
  server.js        sobe o servidor
  app.js           monta o Express (rotas, CORS, erros)
  db.js            leitura e gravação do data/db.json
  auth.js          senhas (scrypt), sessões e o middleware de login
  orders.js        andamento do pedido (por produtora)
  uploads.js       fotos de produto (validação e disco)
  coupons.js       regras dos cupons
  makers.js        perfil de entrega/retirada de cada produtora
  fairs.js         agenda de feiras e eventos
  reviews.js       avaliação de satisfação (médias e índice de recomendação)
  limits.js        limite de tentativas e nome público ("Ana T.")
  data/seed.js     produtos, categorias, produtoras, feiras e tópicos iniciais
  routes/          produtos, auth, pedidos, conta (favoritos e endereços), produtora, admin,
                   feiras, atendimento, forum
test/api.test.js   testes com node:test
```

Os preços do pedido são calculados no servidor; o que vier do navegador é ignorado.
