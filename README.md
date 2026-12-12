# Interlaços

[![CI/CD](https://github.com/Vitwra/Interlacos/actions/workflows/ci-cd.yml/badge.svg)](https://github.com/Vitwra/Interlacos/actions/workflows/ci-cd.yml)
[![Licença: MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-yellow.svg)](LICENSE)
![Node 24](https://img.shields.io/badge/node-24-339933?logo=node.js&logoColor=white)
![React](https://img.shields.io/badge/react-19-61DAFB?logo=react&logoColor=black)

**[Abrir a demonstração](https://vitwra.github.io/Interlacos/)** (GitHub Pages; contas para testar no aviso do topo)

Loja de produtos artesanais e da roça: crochê, queijos, quitandas e hortifrúti
de produtores locais. Projeto da disciplina de Projeto Integrador.

O pagamento não passa pelo site: é feito direto com cada produtora, na retirada
(na casa dela, em feiras, eventos ou encontros) ou na entrega, que ela faz cobrando
uma taxa. O site registra o pedido, como cada parte será recebida, o desconto, o
andamento e quem já pagou.

- [`frontend/`](frontend/README.md): React + Vite
- [`backend/`](backend/README.md): Node.js + Express

## Rodar tudo

Em dois terminais:

```bash
cd backend && npm install && npm run dev     # API em http://localhost:3001
cd frontend && npm install && npm run dev    # site em http://localhost:5173
```

## Dados para a apresentação

Com o servidor desligado, `cd backend && npm run demo` preenche o sistema com ~5 semanas de uso
(pedidos, avaliações, conversas no atendimento e no fórum). Senha de todas as contas: `interlacos123`.
A página **Impacto** (`/impacto`) mostra os números do impacto na comunidade calculados desses dados.
Veja os logins em [`backend/README.md`](backend/README.md#dados-de-demonstração).

## Testes

```bash
cd backend && npm test          # testes automatizados (inclui testes de ataque)
cd backend && npm run auditoria # percorre os fluxos de cliente, produtora, avaliações, fórum e atendimento
cd frontend && npm test         # regras do site: busca e filtros, paginação, produtoras, formas de receber
```

A auditoria sobe a API num banco temporário (não mexe em `data/`), faz o que uma pessoa faria em cada
perfil, tenta o que não deveria conseguir (ver pedido de outra pessoa, mexer no produto de outra produtora,
virar produtora sem código…) e, no fim, reinicia o servidor para conferir o que ficou salvo.

## CI/CD

O workflow [`.github/workflows/ci-cd.yml`](.github/workflows/ci-cd.yml) roda no GitHub Actions:

| Quando | O que faz |
|---|---|
| Todo push e pull request | Testes e auditoria do backend, testes e build do site, verificação de dependências com falha grave (`npm audit`) e uma imagem Docker de teste, que sobe e precisa responder no site e na API |
| Push na `main` | Publica a imagem em `ghcr.io/vitwra/interlacos` (tags `latest` e `sha-…`) |
| Push na `main` | Publica a demonstração no GitHub Pages (veja abaixo) |
| Tag `v*` (ex.: `git tag v1.0.0 && git push --tags`) | Publica a imagem com a versão e cria uma Release com o site compilado |

O Dependabot ([`.github/dependabot.yml`](.github/dependabot.yml)) abre pull requests semanais com
atualizações de dependências, e o CI testa cada uma.

## Demonstração no GitHub Pages

O GitHub Pages só hospeda arquivos, sem servidor. Para a demonstração funcionar lá, o build
`npm run build:pages` (em `frontend/`) empacota o **próprio backend** (`backend/src`, sem cópia nem
reescrita) junto com o site, e ele roda dentro do navegador:

- as peças do Node trocam por versões de navegador (`frontend/src/demo/shims`): Express, disco e
  `node:crypto` (o scrypt dá o mesmo hash do Node, então as senhas das contas de demonstração valem);
- os dados começam com uma cópia de `npm run demo`, gerada no CI, e ficam no `localStorage`:
  cada visitante tem os seus, e o que um faz não aparece para os outros;
- fotos enviadas viram data URLs (sem metadados, como no servidor) e ocupam o espaço do navegador;
- o aviso no topo mostra as contas para testar e volta aos dados originais.

O build normal (`npm run build`) não leva nada disso. O site de verdade, com dados compartilhados,
é a imagem Docker abaixo.

## Produção (Docker)

A imagem traz o site compilado e a API juntos, no mesmo endereço (o cookie de sessão pede isso):

```bash
docker run -d -p 3001:3001 -v interlacos-dados:/data   -e ADMINS=equipe@seudominio.com -e TRUST_PROXY=1   ghcr.io/vitwra/interlacos:latest
```

Os dados (`db.json` e fotos) ficam no volume `/data`. Atrás de um proxy com HTTPS (Nginx, Caddy,
hospedagem), use `TRUST_PROXY=1` para o servidor saber o IP real e marcar o cookie como seguro.
Sem Docker: `cd frontend && npm run build`, depois `SITE_DIR=../frontend/dist npm start` no backend.

## Licença

[MIT](LICENSE) © 2026 Vitwra

