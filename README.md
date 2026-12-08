# LeftBrained

Aplicação Angular para treinar memória, linguagem, atenção, raciocínio lógico e cálculo por meio de jogos rápidos e acessíveis.

## Executar

Requer Node.js 22.5 ou superior (SQLite nativo do Node).

```bash
npm install
npm start
```

Abra `http://localhost:4200`. `npm start` inicia a API local na porta 3001, o Angular com proxy para `/api` e o banco SQLite de contas. Para executar separadamente, use `npm run start:api` e `npm run start:client`.

## O que já funciona

- Dashboard responsivo com busca, categorias e catálogo de jogos.
- Caça-palavras, encontre o número, Contexto, Termo, jogo da memória e desafios de anagramas, sequência, cálculo e forca.
- Instruções e escolha de dificuldade antes de cada rodada, feedback e pontuação ao concluir.
- API local de vocabulário para Contexto, Termo, Anagramas, Forca e Caça-palavras; o dicionário e a moderação são executados no servidor.
- Histórico e resumo de partidas, metas diárias e opções de acessibilidade.
- Preferências e progresso demonstrativo armazenados no navegador deste dispositivo.
- Página inicial com as habilidades em destaque e os jogos disponíveis.
- Cadastro e login em `/criar-conta` e `/entrar`, personalização inicial de nome e avatar, e perfil editável em `/perfil`.
- Sessões autenticadas por cookie HttpOnly; contas, perfis e sessões são persistidos em SQLite no servidor.

## Validação

```bash
npm test
npm run test:api
npm run build
```

O banco de contas é criado em `server/data/leftbrained.sqlite`; defina `LEFTBRAIN_DB_PATH` para escolher outro caminho. O cadastro usa e-mail e senha, e as senhas são armazenadas com hash PBKDF2. As preferências e o progresso dos jogos continuam locais neste dispositivo e não são apresentados como estatísticas sincronizadas da conta.

O ranking do Contexto ainda é demonstrativo e não usa um modelo semântico real. As bibliotecas de moderação também não garantem cobertura total de linguagem ofensiva. A escolha do desafio diário é determinística no servidor.

Os jogos são recreativos e de estímulo. Não substituem avaliação ou tratamento médico.
