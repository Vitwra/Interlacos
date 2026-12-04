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
- `src/data/products.js`: produtos de exemplo. Troque por chamadas ao backend.
- `src/context/CartContext.jsx`: estado do carrinho (salvo no `localStorage`).
- `src/context/AuthContext.jsx`: login, cadastro, sair e edição do perfil.
- `src/api.js`: função `api()` usada para chamar o backend.

## Backend

Login, cadastro e "Dados da conta" usam a API de `../backend`. Suba os dois
(`npm run dev` em cada pasta); o Vite repassa `/api` para a porta 3001.
Para outro endereço, defina `VITE_API_URL` (ex.: `https://minha-api.com/api`).

Catálogo, carrinho e pedidos ainda usam os dados de exemplo de `src/data/products.js`.
