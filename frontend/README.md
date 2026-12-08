# Interlaços — front-end

React + Vite + React Router, com CSS puro.

## Rodar

```bash
cd frontend
npm install
npm run dev      # abre em http://localhost:5173
npm run build    # gera a versão de produção em dist/
```

## Telas

| Rota         | Tela                                                    |
|--------------|---------------------------------------------------------|
| `/`          | Home: Sobre, Produtos, Comunidade, Contato e ajuda      |
| `/login`     | Login e cadastro                                        |
| `/produtos`  | Catálogo com abas (`?categoria=bolsas`), busca e filtro por produtora (`?produtora=`) |
| `/ajuda`     | Perguntas frequentes e atendimento (chamados com conversa) |
| `/forum`     | Fórum da comunidade; `/forum/:id` abre um tópico         |
| `/termos`    | Termos de uso e política de privacidade                  |
| `/feiras`    | Agenda de feiras e eventos; produtoras marcam presença e cadastram feiras |
| `/carrinho`  | Carrinho agrupado por produtora, entrega ou retirada    |
| `/perfil`    | Pedidos (cancelar, avaliar, pedir ajuda), favoritos, atendimento, endereços, dados (e excluir a conta) |
| `/admin`     | Administração: produtoras e cupons (só e-mails de `ADMINS`) |
| `/produtora` | Pedidos recebidos e andamento; `?aba=produtos` cadastra e edita produtos, `?aba=entrega` define entrega e locais de retirada, `?aba=avaliacoes` e `?aba=atendimento` (só contas de produtora) |

## Onde mexer

- `src/styles/global.css`: cores, fontes e botões (variáveis CSS no `:root`).
- `src/components/Yarn.jsx`: os fios de crochê (divisória, sublinhado, progresso).
- `src/components/Doodle.jsx`: as ilustrações (queijo, vaquinha, biscoito…).
- `src/data/products.js`: categorias (com as cores) e formatação de preço.
- `src/context/ProductsContext.jsx`: carrega o catálogo da API.
- `src/context/CartContext.jsx`: estado do carrinho (salvo no `localStorage`).
- `src/context/AuthContext.jsx`: login, cadastro, sair e edição do perfil. A sessão fica num cookie
  HttpOnly que o JavaScript não lê; ao abrir o site, o contexto pergunta a `/auth/eu` quem está logado.
- `src/pages/Perfil.jsx`, `Carrinho.jsx` e `components/MakerProducts.jsx`: só a montagem da tela; as partes
  ficam em `components/perfil/`, `components/carrinho/` e `components/produtora/`.
- `src/api.js`: função `api()` usada para chamar o backend.

## Backend

Catálogo, login, cadastro, perfil (pedidos, favoritos, endereços, dados), finalização
da compra e área da produtora usam a API de `../backend`. Suba os dois
(`npm run dev` em cada pasta); o Vite repassa `/api` para a porta 3001.
Para outro endereço, defina `VITE_API_URL` (ex.: `https://minha-api.com/api`).

O carrinho fica no navegador (`localStorage`) até virar pedido. "Esqueci minha senha" funciona sem
login: a equipe confirma a identidade por telefone e passa um código (veja `../backend/README.md`).
Como a sessão vai em cookie, em produção o site e a API precisam estar no mesmo domínio (ou o
endereço do site listado em `CORS_ORIGIN`).
