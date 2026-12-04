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

Os pontos que dependem do backend estão marcados com `TODO`.
