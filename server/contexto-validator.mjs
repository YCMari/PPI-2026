import { moderate } from '@bielgennaro/content-moderation';
import { Profanity } from '@2toad/profanity';
import { BRISPELL, Word } from '@andsfonseca/palavras-pt-br';
import { CATEGORIAS_FORCA, PALAVRAS_COMUNS_FORCA } from './forca-palavras.mjs';

Word.library = BRISPELL;
const PALAVRAS_COMPLEMENTARES_VALIDAS = new Set(['areio']);
const moderacaoMultilingue = new Profanity({ languages: ['pt'], unicodeWordBoundaries: true });

const normalizar = (texto) => texto
  .normalize('NFD')
  .replace(/\p{M}/gu, '')
  .toLocaleLowerCase('pt-BR');

const palavras = Word.getAllWords(0, false, false, false, false);
const vocabulario = new Map();
const grafiasExatas = new Set();
const palavrasPorTamanho = new Map();

for (const palavra of palavras) {
  const grafia = palavra.trim().toLocaleLowerCase('pt-BR');
  if (!/^\p{L}+$/u.test(grafia)) continue;
  grafiasExatas.add(grafia);
  const chave = normalizar(grafia);
  const grafias = vocabulario.get(chave) ?? new Set();
  grafias.add(grafia);
  vocabulario.set(chave, grafias);
}

for (const grafia of PALAVRAS_COMPLEMENTARES_VALIDAS) {
  const chave = normalizar(grafia);
  const grafias = vocabulario.get(chave) ?? new Set();
  grafias.add(grafia);
  vocabulario.set(chave, grafias);
  grafiasExatas.add(grafia);
}

for (const palavra of vocabulario.keys()) {
  const tamanho = [...palavra].length;
  const palavrasDoTamanho = palavrasPorTamanho.get(tamanho) ?? [];
  palavrasDoTamanho.push(palavra);
  palavrasPorTamanho.set(tamanho, palavrasDoTamanho);
}

const substituicoesLeet = new Map([
  ['0', 'o'], ['1', 'i'], ['!', 'i'], ['3', 'e'], ['4', 'a'],
  ['@', 'a'], ['5', 's'], ['$', 's'], ['7', 't'], ['*', 'u'],
]);

const mensagens = {
  vazia: 'Digite uma palavra para continuar.',
  formato: 'Essa palavra não existe no nosso vocabulário. Tente outra!',
  inexistente: 'Essa palavra não existe no nosso vocabulário. Tente outra!',
  proibida: 'Essa palavra não vale! Escolha outra palavra.',
  duplicada: 'Você já tentou essa palavra!',
};

function palavraParaModeracao(entrada) {
  return normalizar([...entrada].map((caractere) => substituicoesLeet.get(caractere) ?? caractere).join(''))
    .replace(/[^\p{L}]/gu, '');
}

function resultadoInvalido(motivo) {
  return { valid: false, reason: motivo, message: mensagens[motivo] };
}

function ehOfensiva(palavra) {
  return !moderate(palavra, { language: 'pt-br' }).isClean
    || moderacaoMultilingue.exists(palavra, ['pt']);
}

export function validarPalpiteContexto(entrada, tentativas = []) {
  if (typeof entrada !== 'string' || !entrada.trim()) return resultadoInvalido('vazia');
  const original = entrada.trim().replace(/\s+/g, ' ');
  const paraModeracao = palavraParaModeracao(original);
  if (paraModeracao && ehOfensiva(paraModeracao)) return resultadoInvalido('proibida');
  if (original.length > 30 || !/^\p{L}+(?:-\p{L}+)*$/u.test(original)) return resultadoInvalido('formato');

  const chave = normalizar(original);
  if (!vocabulario.has(chave)) return resultadoInvalido('inexistente');

  const chavesTentadas = new Set(
    tentativas.filter((palavra) => typeof palavra === 'string').map((palavra) => normalizar(palavra)),
  );
  if (chavesTentadas.has(chave)) return resultadoInvalido('duplicada');

  const digitadaMinuscula = original.toLocaleLowerCase('pt-BR');
  const opcoesDeGrafia = vocabulario.get(chave);
  const grafiasAcentuadas = [...opcoesDeGrafia].filter(
    (grafia) => normalizar(grafia) === chave && grafia !== normalizar(grafia),
  );
  const grafia = grafiasExatas.has(digitadaMinuscula)
    ? grafiasAcentuadas.length === 1 && opcoesDeGrafia.size === 2
      ? grafiasAcentuadas[0]
      : original
    : opcoesDeGrafia.size === 1
      ? [...opcoesDeGrafia][0]
      : original;

  return { valid: true, word: grafia };
}

export function obterPalavraDesafio(jogo, dificuldade) {
  const faixas = {
    termo: { Fácil: [5, 5], Médio: [5, 5], Difícil: [5, 5] },
    forca: { Fácil: [3, 5], Médio: [5, 8], Difícil: [7, 12] },
  };
  const faixa = faixas[jogo]?.[dificuldade];
  if (!faixa) throw new TypeError('Jogo ou dificuldade inválidos.');
  if (jogo === 'forca') {
    return obterDesafioForca(dificuldade).word;
  }

  const candidatas = [];
  for (let tamanho = faixa[0]; tamanho <= faixa[1]; tamanho += 1) {
    candidatas.push(...(palavrasPorTamanho.get(tamanho) ?? []));
  }
  for (let tentativa = 0; tentativa < 200 && candidatas.length; tentativa += 1) {
    const palavra = candidatas[Math.floor(Math.random() * candidatas.length)];
    if (!palavra) continue;
    const validacao = validarPalpiteContexto(palavra);
    if (validacao.valid && validacao.word) return palavra.toLocaleUpperCase('pt-BR');
  }
  throw new Error('Não foi possível selecionar uma palavra válida para o desafio.');
}

export function obterDesafioForca(dificuldade, categoria = 'Todas', palavrasUsadas = []) {
  const faixas = {
    Fácil: [3, 5],
    Médio: [5, 8],
    Difícil: [7, 12],
  };
  const faixa = faixas[dificuldade];
  if (!faixa) throw new TypeError('Dificuldade inválida.');
  if (categoria !== 'Todas' && !Object.hasOwn(CATEGORIAS_FORCA, categoria)) {
    throw new TypeError('Categoria da Forca inválida.');
  }

  const usadas = new Set((Array.isArray(palavrasUsadas) ? palavrasUsadas : [])
    .filter((palavra) => typeof palavra === 'string')
    .map((palavra) => normalizar(palavra)));
  const categorias = categoria === 'Todas'
    ? Object.entries(CATEGORIAS_FORCA)
    : [[categoria, CATEGORIAS_FORCA[categoria]]];
  const disponiveis = categorias.flatMap(([nome, dados]) => {
    const palavras = dados.palavras.filter((palavra) => {
      const tamanho = [...normalizar(palavra)].length;
      return tamanho >= faixa[0]
        && tamanho <= faixa[1]
        && !usadas.has(normalizar(palavra))
        && PALAVRAS_COMUNS_FORCA.includes(palavra);
    });
    return palavras.length ? [{ categoria: nome, descricao: dados.descricao, palavras }] : [];
  });
  if (!disponiveis.length) {
    throw new Error(`Não há palavras disponíveis em ${categoria} para esta dificuldade.`);
  }

  const grupo = disponiveis[Math.floor(Math.random() * disponiveis.length)];
  const palavra = grupo.palavras[Math.floor(Math.random() * grupo.palavras.length)];
  const validacao = validarPalpiteContexto(palavra);
  if (!validacao.valid || !validacao.word) {
    throw new Error('A lista de respostas comuns da Forca contém uma palavra inválida.');
  }
  return {
    word: palavra.toLocaleUpperCase('pt-BR'),
    category: grupo.categoria,
    clue: grupo.descricao,
  };
}

export function obterPalavrasAnagrama(dificuldade) {
  const faixas = {
    Fácil: [3, 5],
    Médio: [5, 8],
    Difícil: [7, 11],
  };
  const faixa = faixas[dificuldade];
  if (!faixa) throw new TypeError('Dificuldade inválida.');
  const candidatas = [];
  for (const palavra of PALAVRAS_COMUNS_FORCA) {
    const tamanho = [...normalizar(palavra)].length;
    if (tamanho >= faixa[0] && tamanho <= faixa[1]) candidatas.push(palavra);
  }
  const selecionadas = [];
  for (let tentativa = 0; tentativa < 2000 && selecionadas.length < 4; tentativa += 1) {
    const palavra = candidatas[Math.floor(Math.random() * candidatas.length)];
    if (!palavra || selecionadas.includes(palavra) || !validarPalpiteContexto(palavra).valid) continue;
    if (selecionadas.length && !selecionadas.some((outra) => [...palavra].some((letra) => outra.includes(letra)))) continue;
    selecionadas.push(palavra);
  }
  if (selecionadas.length !== 4) {
    throw new Error('Não foi possível formar um tabuleiro de anagramas.');
  }
  return selecionadas.map((palavra) => palavra.toLocaleUpperCase('pt-BR'));
}

export const tamanhoVocabularioContexto = vocabulario.size;
