# Minha Dieta

Baseline da implantação Vercel de 06/12/2026. Aplicação pessoal com HTML/CSS/JS, API Node.js e Neon Postgres.

## Configuração

- Node.js 22; `npm install`; `npx vercel dev` para desenvolvimento local.
- Variáveis de ambiente privadas: `DATABASE_URL` e `DIET_ACCESS_KEY`.
- Execute `db/schema.sql` em um banco de desenvolvimento antes de testar.
- Produção: https://minha-dieta-neon.vercel.app

## Problema aberto

No iPhone, o painel fica preso em “Carregando seu painel…”. Hipótese prioritária: o formato de data retornado por `Intl.DateTimeFormat('en-CA').format()` pode não ser ISO no Safari; a inicialização pode falhar em `toISOString()` antes de `load()`. Ainda não confirmado em WebKit. Verificar também erros de JavaScript, timeout da API, autenticação e persistência. Não considerar a aplicação homologada apenas porque o deploy está READY.

Este repositório contém a baseline, não a correção. HTML recuperado da página publicada; API reproduzida a partir do código originalmente enviado ao deploy, pois a exportação da Vercel veio truncada. Não commitar segredos. A conexão com Git da Vercel ainda não foi configurada.
