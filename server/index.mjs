import { createServer } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { criarManipuladorAutenticacao } from './autenticacao.mjs';
import {
  obterPalavraDesafio,
  obterDesafioForca,
  obterPalavrasAnagrama,
  validarPalpiteContexto,
} from './contexto-validator.mjs';
import { avaliarPalpiteContexto, obterDesafioContexto } from './contexto-data.mjs';
import {
  selecionarPalavrasCacaPalavras,
  temasCacaPalavras,
} from './caca-palavras-data.mjs';

const porta = Number(process.env.PORT ?? 3001);
const host = process.env.HOST ?? '127.0.0.1';
const diretorioServidor = dirname(fileURLToPath(import.meta.url));
const caminhoBanco = process.env.LEFTBRAIN_DB_PATH ?? join(diretorioServidor, 'data', 'leftbrained.sqlite');
mkdirSync(dirname(caminhoBanco), { recursive: true });
const banco = new DatabaseSync(caminhoBanco);
const lidarComAutenticacao = criarManipuladorAutenticacao(banco, {
  secureCookies: process.env.NODE_ENV === 'production',
});

function enviarJson(resposta, status, corpo) {
  resposta.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
  });
  resposta.end(JSON.stringify(corpo));
}

async function lerJson(requisicao) {
  const partes = [];
  let tamanho = 0;
  for await (const parte of requisicao) {
    tamanho += parte.length;
    if (tamanho > 8192) throw new RangeError('Corpo da requisição excede o limite.');
    partes.push(parte);
  }
  return JSON.parse(Buffer.concat(partes).toString('utf8'));
}

function corpoValido(corpo) {
  return corpo !== null && typeof corpo === 'object' && !Array.isArray(corpo);
}

const servidor = createServer(async (requisicao, resposta) => {
  if (await lidarComAutenticacao(requisicao, resposta)) return;

  if (requisicao.method === 'GET' && requisicao.url === '/api/health') {
    enviarJson(resposta, 200, { ok: true });
    return;
  }

  if (requisicao.method === 'GET' && requisicao.url === '/api/caca-palavras/temas') {
    enviarJson(resposta, 200, {
      themes: Object.entries(temasCacaPalavras).map(([id, tema]) => ({ id, name: tema.nome })),
    });
    return;
  }

  const rotasPost = [
    '/api/contexto/desafio',
    '/api/contexto/palpite',
    '/api/vocabulario/validar',
    '/api/vocabulario/desafio',
    '/api/caca-palavras/palavras',
  ];
  if (requisicao.method !== 'POST' || !rotasPost.includes(requisicao.url)) {
    enviarJson(resposta, 404, { error: 'Endpoint não encontrado.' });
    return;
  }

  try {
    const corpo = await lerJson(requisicao);
    if (!corpoValido(corpo)) {
      enviarJson(resposta, 400, { error: 'Formato de requisição inválido.' });
      return;
    }

    if (requisicao.url === '/api/contexto/desafio') {
      try {
        enviarJson(resposta, 200, obterDesafioContexto(corpo.difficulty, corpo.date));
      } catch (erro) {
        enviarJson(resposta, 400, { error: erro.message });
      }
      return;
    }

    if (requisicao.url === '/api/contexto/palpite') {
      const tentativas = Array.isArray(corpo.attempts) ? corpo.attempts.slice(0, 1000) : [];
      const validacao = validarPalpiteContexto(corpo.word, tentativas);
      if (!validacao.valid) {
        enviarJson(resposta, 200, validacao);
        return;
      }
      try {
        enviarJson(resposta, 200, {
          ...validacao,
          ...avaliarPalpiteContexto(corpo.difficulty, validacao.word, tentativas, corpo.date),
        });
      } catch (erro) {
        enviarJson(resposta, 400, { error: erro.message });
      }
      return;
    }

    if (requisicao.url === '/api/vocabulario/validar') {
      if (corpo.game !== 'termo') {
        enviarJson(resposta, 400, { error: 'Jogo inválido.' });
        return;
      }
      const resultado = validarPalpiteContexto(
        corpo.word,
        Array.isArray(corpo.attempts) ? corpo.attempts.slice(0, 1000) : [],
      );
      if (resultado.valid && [...resultado.word].length !== 5) {
        enviarJson(resposta, 200, {
          valid: false,
          reason: 'tamanho',
          message: 'A palavra precisa ter 5 letras.',
        });
        return;
      }
      enviarJson(resposta, 200, resultado);
      return;
    }

    if (requisicao.url === '/api/vocabulario/desafio') {
      try {
        if (corpo.game === 'anagramas') {
          enviarJson(resposta, 200, { words: obterPalavrasAnagrama(corpo.difficulty) });
        } else if (corpo.game === 'forca') {
          enviarJson(resposta, 200, {
            ...obterDesafioForca(
              corpo.difficulty,
              corpo.category ?? 'Todas',
              Array.isArray(corpo.usedWords) ? corpo.usedWords.slice(0, 100) : [],
            ),
          });
        } else {
          enviarJson(resposta, 200, { word: obterPalavraDesafio(corpo.game, corpo.difficulty) });
        }
      } catch (erro) {
        const status = erro instanceof TypeError ? 400 : 503;
        enviarJson(resposta, status, { error: erro.message });
      }
      return;
    }

    if (requisicao.url === '/api/caca-palavras/palavras') {
      try {
        enviarJson(resposta, 200, {
          words: selecionarPalavrasCacaPalavras(corpo.theme, corpo.difficulty),
        });
      } catch (erro) {
        const status = erro instanceof TypeError ? 400 : 503;
        enviarJson(resposta, status, { error: erro.message });
      }
    }
  } catch (erro) {
    if (erro instanceof RangeError) {
      enviarJson(resposta, 413, { error: 'Requisição muito grande.' });
    } else if (erro instanceof SyntaxError) {
      enviarJson(resposta, 400, { error: 'JSON inválido.' });
    } else {
      console.error('Erro interno na API de vocabulário.', erro);
      enviarJson(resposta, 500, { error: 'Erro interno na API de vocabulário.' });
    }
  }
});

servidor.listen(porta, host, () => {
  console.log(`API de vocabulário disponível em http://${host}:${porta}`);
});

for (const sinal of ['SIGINT', 'SIGTERM']) {
  process.on(sinal, () => servidor.close(() => {
    banco.close();
    process.exit(0);
  }));
}
