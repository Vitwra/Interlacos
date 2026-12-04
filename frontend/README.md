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
| `/produtos`  | Catálogo com abas (`?categoria=bolsas`) e busca         |
| `/carrinho`  | Carrinho agrupado por produtora, entrega ou retirada    |
| `/perfil`    | Pedidos, favoritos, receitas, endereços, dados          |

## Onde mexer

- `src/styles/global.css`: cores, fontes e botões (variáveis CSS no `:root`).
- `src/components/Yarn.jsx`: os fios de crochê (divisória, sublinhado, progresso).
- `src/components/Doodle.jsx`: as ilustrações (queijo, vaquinha, biscoito…).
- `src/data/products.js`: categorias (com as cores) e formatação de preço.
- `src/context/ProductsContext.jsx`: carrega o catálogo da API.
- `src/context/CartContext.jsx`: estado do carrinho (salvo no `localStorage`).
- `src/context/AuthContext.jsx`: login, cadastro, sair e edição do perfil.
- `src/api.js`: função `api()` usada para chamar o backend.

## Backend

Catálogo, login, cadastro, "Dados da conta", finalização da compra e "Meus pedidos"
usam a API de `../backend`. Suba os dois
(`npm run dev` em cada pasta); o Vite repassa `/api` para a porta 3001.
Para outro endereço, defina `VITE_API_URL` (ex.: `https://minha-api.com/api`).

Favoritos, receitas e endereços do perfil ainda são de exemplo. O carrinho fica no
navegador (`localStorage`) até virar pedido.
