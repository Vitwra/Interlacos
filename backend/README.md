# Interlaços — backend

API em Node.js + Express. Os dados ficam em `data/db.json` (criado sozinho na
primeira execução, fora do git).

## Rodar

```bash
cd backend
npm install
npm run dev      # http://localhost:3001/api (reinicia ao salvar)
npm test         # testes da API
npm run demo     # dados de demonstração (com o servidor desligado)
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
| POST   | `/api/auth/cadastro`     |       | `{ nome, email, senha (8+), aceite: true }` → `{ usuario }` e cookie de sessão (como no login) |
| POST   | `/api/auth/login`        |       | `{ email, senha }` → `{ usuario }` e cookie de sessão (com `X-Auth-Mode: bearer`, também `token`). 5 erros por e-mail em 15 min → 429 |
| POST   | `/api/auth/recuperar`    |       | `{ email, contato? }` → 202 sempre (esqueci minha senha) |
| POST   | `/api/auth/redefinir`    |       | `{ email, codigo, senha }` → troca a senha com o código da equipe |
| POST   | `/api/conta/produtora`   |  ✓    | `{ codigo }` → ativa o acesso de produtora (código de convite) |
| POST   | `/api/auth/sair`         |  ✓    | Encerra a sessão                                 |
| GET    | `/api/auth/eu`           |  ✓    | Dados de quem está logado                        |
| PATCH  | `/api/auth/eu`           |  ✓    | `{ nome?, telefone? }`                           |
| DELETE | `/api/auth/eu`           |  ✓    | `{ senha }` → exclui a conta e anonimiza os pedidos (LGPD) |
| GET    | `/api/pedidos`           |  ✓    | Pedidos do usuário                               |
| GET    | `/api/pedidos/:codigo`   |  ✓    | Um pedido                                        |
| POST   | `/api/pedidos/:codigo/cancelar` | ✓ | `{ produtora?, motivo? }`: só enquanto a parte está "Recebido"; devolve o estoque |
| PUT    | `/api/pedidos/:codigo/avaliacao` | ✓ | `{ produtora, nota, aspectos: { produto, descricao, atendimento, recebimento }, recomenda: 0..10, conselho? }`, depois da entrega |
| PUT/DELETE | `/api/pedidos/:codigo/avaliacao/foto?produtora=` | ✓ | Foto opcional do produto recebido (corpo = o arquivo); precisa da avaliação antes |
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
| GET/PUT | `/api/produtora/perfil` | produtora | `{ nota, fazEntrega, taxaEntrega, areaEntrega, pontos: [{ id?, tipo, nome, endereco, quando }], bio?, whatsapp?, exibirWhatsapp? }` |
| PUT/DELETE | `/api/produtora/perfil/foto` | produtora | Foto do perfil público (corpo = o arquivo, como a foto de produto) |
| GET    | `/api/produtora/produtos` | produtora | Produtos dela, inclusive pausados, com `guardadoPedidos`, `vendidoSite` e `vendidoFora` |
| POST   | `/api/produtora/produtos` | produtora | `{ name, desc, category, price, stock, perishable?, kind?, bg?, active? }` |
| PUT    | `/api/produtora/produtos/:id` | produtora | Troca só os campos enviados (ex.: `{ stock: 0 }`, `{ active: false }`) |
| PUT    | `/api/produtora/produtos/:id/foto` | produtora | Corpo = o arquivo (`Content-Type: image/jpeg`, `png` ou `webp`, até 2 MB) |
| DELETE | `/api/produtora/produtos/:id/foto` | produtora | Tira a foto (volta o desenho)                 |
| POST   | `/api/produtora/produtos/:id/venda-fora` | produtora | `{ qtd, feiraId? }`: vendeu fora do site; baixa a reserva do site |
| GET    | `/api/produtora/vendas` | produtora | Vendas registradas fora do site |
| DELETE | `/api/produtora/vendas/:id` | produtora | Desfaz o registro e devolve as unidades ao site |
| GET    | `/api/uploads/:arquivo`  |       | As fotos enviadas                                |
| GET    | `/api/impacto`           |       | Impacto na comunidade: renda paga às produtoras, clientes, feiras, satisfação, fórum (só números agregados) |
| POST   | `/api/cupons/validar`    |       | `{ codigo, subtotal }` → `{ codigo, desconto, descricao }` (prévia) |
| GET/POST | `/api/admin/produtoras` | admin | Lista / libera uma produtora `{ email, maker, fazEntrega?, taxaEntrega?, areaEntrega? }` e devolve o `codigo` de convite |
| DELETE | `/api/admin/produtoras/:email` | admin | Tira o acesso (só as cadastradas pelo site)   |
| POST   | `/api/admin/produtoras/:email/convite` | admin | Gera um código de convite novo (o anterior deixa de valer) |
| GET    | `/api/admin/recuperacoes` | admin | Pedidos de "esqueci minha senha" em aberto |
| POST   | `/api/admin/recuperacoes/:id/codigo` | admin | Gera o código de troca de senha (24 h, uso único) |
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

Rotas com login usam o cookie de sessão (site) ou `Authorization: Bearer <token>` (clientes de API).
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
  Mudar a data, o horário ou o endereço atualiza os pedidos em andamento. Com pedido para retirar
  na feira, a produtora não desmarca a presença e a feira não pode ser apagada.
  Uma feira só aceita pedidos até 24 h antes do início (`aceitaPedidos`), para dar tempo de preparar (RN02).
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

## Perfil público da produtora

`GET /api/produtoras` devolve, além da entrega e dos locais, `bio`, `foto` e `whatsapp`. O número só
aparece quando a produtora marca `exibirWhatsapp` (consentimento); senão vem `null`. O site mostra
esses dados no topo do catálogo filtrado (`/produtos?produtora=…`), com link do WhatsApp e mensagem pronta.

## Dados de demonstração

`npm run demo` (com o servidor desligado) monta ~5 semanas de uso: 9 produtoras, 11 clientes, 25 pedidos
em todas as etapas, avaliações com recados, vendas na feira, chamados com conversa entre cliente,
produtora e equipe, e um fórum com produtoras trocando dicas e clientes contando experiências. Tudo é
criado pela própria API (passa pelas mesmas regras do site) e depois as datas são espalhadas pelas
últimas semanas. O banco anterior fica em `data/db.antes-da-demo.json` (só na primeira vez).
Senha de todas as contas: `interlacos123`.

| Perfil | E-mail |
|--------|--------|
| Cliente | `mariana@exemplo.test` (também helena, carlos, antonio, joana…) |
| Produtora | `boavista@exemplo.test` (Sítio Boa Vista), `marlei@exemplo.test`, `neide@exemplo.test`… |
| Produtora nova (entrou pela Ajuda) | `cida@exemplo.test` (Doces da Cida) |
| Administração | `admin@exemplo.test` |

## Pedido: cancelar e recusar

Andamento por produtora: 1 Recebido → 2 Em preparo → 3 A caminho/Pronto para retirada → 4 Entregue, ou 0 Cancelado.
A produtora anda uma etapa por vez e pode voltar uma (clique errado), mas não depois que o cliente avaliou
nem com o pagamento registrado em "Entregue".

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
foto para no máximo 1200 px e WebP antes de enviar, e o servidor também tira os
metadados (localização, câmera) de qualquer foto que chegue.
Cada produtora tem o próprio andamento; para o cliente, o pedido anda no ritmo da
produtora mais atrasada. Reinicie o servidor depois de mudar o `.env`.

## Estrutura

```
src/
  server.js        sobe o servidor (lê o .env)
  app.js           monta o Express: cabeçalhos de proteção, CORS, rotas e erros
  db.js            leitura e gravação do data/db.json (gravação atômica)
  errors.js        HttpError e o tratamento de erros
  validate.js      validação de entrada: textos, e-mail, chaves seguras (hasKey) e busca sem acento
  auth.js          senhas (scrypt), sessões e os middlewares de login, produtora e administração
  limits.js        limite de tentativas (os de segurança ficam gravados no db.json)
  makerAccounts.js código de convite para ativar o acesso de produtora
  passwordReset.js esqueci minha senha: pedido, código da equipe e troca
  people.js        como cada pessoa aparece em público ("Ana T.", produtora, equipe)
  products.js      produto: formato público e validação do formulário
  orders.js        pedido: andamento por produtora, cancelamento, divisão do cupom e as visões
                   do cliente e da produtora
  makers.js        perfil da produtora: entrega, locais, história e WhatsApp
  fairs.js         agenda de feiras (e a regra das 24 h)
  coupons.js       regras dos cupons
  reviews.js       avaliação de satisfação (médias e índice de recomendação)
  uploads.js       fotos (tipo conferido pelos bytes, tamanho e disco)
  imageMeta.js     tira GPS e outros metadados das fotos (JPEG, PNG, WebP)
  data/seed.js     produtos, categorias, produtoras, feiras e tópicos iniciais
  routes/          só a parte HTTP de cada área: produtos, auth, conta, pedidos, cupons,
                   produtora, admin, feiras, atendimento, forum, impacto
test/api.test.js   testes com node:test (inclui testes de ataque)
scripts/auditoria.js  auditoria de ponta a ponta dos fluxos (npm run auditoria; roda no CI)
```

As rotas não guardam regra de negócio: elas leem a requisição, chamam os módulos de domínio
(`orders`, `products`, `makers`…) e respondem. Cada módulo tem uma responsabilidade só.

## Segurança

- **Senhas** com scrypt e sal; **sessões** guardadas só como hash do token, com validade de 30 dias.
  O login demora o mesmo com e sem conta (não revela quem está cadastrado).
- **Sessão em cookie HttpOnly** (`sid`, `SameSite=Strict`, `Secure` com HTTPS): o JavaScript da página nunca
  vê o token, então um XSS não consegue roubar a sessão. Com cookie, pedidos que mudam algo precisam vir do
  próprio site (`Origin` igual ao do servidor ou listado em `CORS_ORIGIN`), contra CSRF. Clientes de API
  (testes, `scripts/demo.js`) mandam `X-Auth-Mode: bearer`, recebem o token no corpo e usam
  `Authorization: Bearer`.
- **Acesso de produtora com código de convite**: o site não confirma e-mail, então liberar só o e-mail
  deixaria quem criasse a conta primeiro virar a produtora. A administração recebe um código de uso único
  (`ABCD-EFGH`, vale 14 dias, só o hash fica salvo), entrega pessoalmente ou por telefone, e o acesso só vale
  quando a dona da conta com aquele e-mail digita o código em *Perfil › Dados da conta*
  (`POST /api/conta/produtora`, 5 tentativas a cada 15 min). Dá para gerar um código novo
  (`POST /api/admin/produtoras/:email/convite`). Acessos criados antes disso continuam valendo.
  Se a produtora excluir a conta, o acesso sai junto (uma conta nova com o e-mail precisa de outro
  convite) e, se ninguém mais atende pela produção, os produtos saem da loja.
- **Esqueci minha senha (RF03), sem login**: `POST /api/auth/recuperar` responde igual com e sem conta.
  A equipe vê o pedido em *Administração › Senhas*, liga para o telefone da conta para confirmar a identidade
  e gera um código de 8 números (24 h, uso único). Com ele, `POST /api/auth/redefinir` troca a senha e encerra
  todas as sessões. Quando houver envio de e-mail, é esse mesmo código que vai no e-mail.
- **Limites de tentativas**: login (5 por e-mail e 30 por IP a cada 15 min), cadastro (10 por IP por hora),
  cupom (20 por IP a cada 15 min), código de convite, recuperação de senha, excluir conta, fórum e
  atendimento. Os limites de segurança (login, cadastro, cupom, convite, senha, excluir conta) ficam gravados
  no db.json (só o hash do e-mail/IP, e o que venceu é apagado): reiniciar o servidor não libera quem
  estava chutando senha. Em produção atrás de proxy,
  configure `TRUST_PROXY` para o IP de cada pessoa ser o verdadeiro.
- **Entrada validada** no servidor: tipos, tamanhos (senha até 128, nome até 80…) e listas fixas.
  Nomes vindos do usuário nunca acessam chaves herdadas (`__proto__`, `constructor`), o que evita
  *prototype pollution* (`validate.js`, `hasKey`).
- **Quem vê o quê**: cada rota confere o dono (pedido, chamado, produto). A produtora vê só a parte dela do
  pedido e o endereço só quando entrega; o recado da avaliação vai só para ela; o WhatsApp só aparece com
  consentimento; o fórum mostra "Ana T.", sem e-mail.
- **Fotos**: o tipo é conferido pelos primeiros bytes, até 2 MB, com nome aleatório. O servidor tira os
  metadados antes de gravar (GPS, câmera, data: Exif/XMP/IPTC no JPEG, blocos de texto no PNG, EXIF/XMP no
  WebP), sem mexer nos pixels (`imageMeta.js`). O site também já tira no navegador ao reduzir a foto.
- **Cabeçalhos**: `nosniff`, `X-Frame-Options: DENY`, CSP sem origens e sem `X-Powered-By`.
- **Dados**: `data/` e `.env` ficam fora do git; o db.json é gravado só com permissão do dono.


Os preços do pedido são calculados no servidor; o que vier do navegador é ignorado.
