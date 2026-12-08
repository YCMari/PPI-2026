import { describe, expect, it } from 'vitest';
import {
  obterPalavraDesafio,
  obterDesafioForca,
  obterPalavrasAnagrama,
  validarPalpiteContexto,
  tamanhoVocabularioContexto,
} from './contexto-validator.mjs';
import { avaliarPalpiteContexto, obterDesafioContexto } from './contexto-data.mjs';
import { selecionarPalavrasCacaPalavras } from './caca-palavras-data.mjs';
import { CATEGORIAS_FORCA, PALAVRAS_COMUNS_FORCA } from './forca-palavras.mjs';

describe('validador de vocabulário em português', () => {
  it('carrega uma base ampla e exclui nomes próprios comuns', () => {
    expect(tamanhoVocabularioContexto).toBeGreaterThan(200_000);
    expect(validarPalpiteContexto('qzxwplm').valid).toBe(false);
  });

  describe('desafios diários do Contexto', () => {
    it('retorna o mesmo desafio para a mesma data sem expor a resposta', () => {
      const desafio = obterDesafioContexto('Fácil', '2026-12-06');
      expect(obterDesafioContexto('Fácil', '2026-12-06')).toEqual(desafio);
      expect(desafio.data).toBe('2026-12-06');
      expect(desafio).not.toHaveProperty('resposta');
    });

    it('avalia os palpites usando a data selecionada e rejeita datas futuras ou inválidas', () => {
      const hoje = new Date().toISOString().slice(0, 10);
      const amanha = new Date(`${hoje}T00:00:00.000Z`);
      amanha.setUTCDate(amanha.getUTCDate() + 1);
      expect(() => obterDesafioContexto('Fácil', amanha.toISOString().slice(0, 10)))
        .toThrow('A data do desafio não pode estar no futuro.');
      expect(() => obterDesafioContexto('Fácil', '2026-02-31')).toThrow('Data inválida.');
      expect(avaliarPalpiteContexto('Fácil', 'MAR', [], '2026-12-06')).toHaveProperty('proximity');
    });
  });

  it('aceita palavras acentuadas, sem acento, maiúsculas e flexionadas', () => {
    expect(validarPalpiteContexto('árvore').valid).toBe(true);
    expect(validarPalpiteContexto('arvore').word).toBe('árvore');
    expect(validarPalpiteContexto('coracao').word).toBe('coração');
    expect(validarPalpiteContexto('LAPIS').word).toBe('lápis');
    expect(validarPalpiteContexto('falávamos').valid).toBe(true);
    expect(validarPalpiteContexto('areio')).toMatchObject({ valid: true, word: 'areio' });
    expect(validarPalpiteContexto('AREIO').valid).toBe(true);
  });

  it('preserva a entrada quando a retirada de acentos é ambígua', () => {
    expect(validarPalpiteContexto('pode').word).toBe('pode');
    expect(validarPalpiteContexto('avo').word).toBe('avo');
    expect(validarPalpiteContexto('avó').word).toBe('avó');
    expect(validarPalpiteContexto('avô').word).toBe('avô');
  });

  it('bloqueia termos ofensivos antes de aceitar o vocabulário', () => {
    expect(validarPalpiteContexto('zxcvbnm').reason).toBe('inexistente');
    expect(validarPalpiteContexto('puta').reason).toBe('proibida');
    expect(validarPalpiteContexto('p0rra').reason).toBe('proibida');
    expect(validarPalpiteContexto('p*t@').reason).toBe('proibida');
    expect(validarPalpiteContexto('disputado').valid).toBe(true);
  });

  it('distingue entradas vazias, formatação inválida e palavras repetidas', () => {
    expect(validarPalpiteContexto('   ').reason).toBe('vazia');
    expect(validarPalpiteContexto('1234').reason).toBe('formato');
    expect(validarPalpiteContexto('árvore', ['ARVORE']).reason).toBe('duplicada');
  });

  it.each([
    ['termo', 'Fácil', 5],
    ['forca', 'Difícil', 7],
  ])('seleciona uma palavra de vocabulário para %s/%s', (jogo, dificuldade, tamanhoMinimo) => {
    const palavra = obterPalavraDesafio(jogo, dificuldade);
    expect(palavra).toMatch(jogo === 'termo' ? /^[A-Z]+$/ : /^\p{Lu}+$/u);
    expect(palavra.length).toBeGreaterThanOrEqual(tamanhoMinimo);
    expect(validarPalpiteContexto(palavra).valid).toBe(true);
  });

  it.each([
    ['Fácil', 3, 5],
    ['Médio', 5, 8],
    ['Difícil', 7, 12],
  ])('seleciona apenas respostas comuns da Forca em %s', (dificuldade, minimo, maximo) => {
    expect(PALAVRAS_COMUNS_FORCA.every((palavra) => validarPalpiteContexto(palavra).valid)).toBe(true);
    expect(PALAVRAS_COMUNS_FORCA.map((palavra) => palavra.toLocaleUpperCase('pt-BR')))
      .not.toContain('METEI');
    for (let tentativa = 0; tentativa < 25; tentativa += 1) {
      const palavra = obterPalavraDesafio('forca', dificuldade);
      expect(PALAVRAS_COMUNS_FORCA).toContain(palavra.toLocaleLowerCase('pt-BR'));
      expect([...palavra].length).toBeGreaterThanOrEqual(minimo);
      expect([...palavra].length).toBeLessThanOrEqual(maximo);
      expect(validarPalpiteContexto(palavra).valid).toBe(true);
    }
  });

  it('oferece palavras válidas por categoria e dificuldade, respeitando exclusões', () => {
    const niveis = [
      ['Fácil', 3, 5],
      ['Médio', 5, 8],
      ['Difícil', 7, 12],
    ];
    for (const [categoria, dados] of Object.entries(CATEGORIAS_FORCA)) {
      for (const [dificuldade, minimo, maximo] of niveis) {
        const desafio = obterDesafioForca(dificuldade, categoria);
        expect(desafio.category).toBe(categoria);
        expect(desafio.clue).toBe(dados.descricao);
        expect(validarPalpiteContexto(desafio.word).valid).toBe(true);
        expect([...desafio.word].length).toBeGreaterThanOrEqual(minimo);
        expect([...desafio.word].length).toBeLessThanOrEqual(maximo);
      }
    }

    const primeiro = obterDesafioForca('Fácil', 'Animais');
    const proximo = obterDesafioForca('Fácil', 'Animais', [primeiro.word]);
    expect(proximo.word).not.toBe(primeiro.word);
    expect(() => obterDesafioForca('Fácil', 'Categoria inválida')).toThrow('Categoria da Forca inválida.');
  });

  it.each([
    ['Fácil', 3, 5],
    ['Médio', 5, 8],
    ['Difícil', 7, 11],
  ])('gera quatro palavras comuns, válidas e relacionadas por letras para Anagramas em %s', (dificuldade, minimo, maximo) => {
    const palavras = obterPalavrasAnagrama(dificuldade);
    expect(palavras).toHaveLength(4);
    expect(new Set(palavras).size).toBe(4);
    expect(palavras.every((palavra) =>
      PALAVRAS_COMUNS_FORCA.includes(palavra.toLocaleLowerCase('pt-BR'))
      && [...palavra].length >= minimo
      && [...palavra].length <= maximo
      && validarPalpiteContexto(palavra).valid,
    )).toBe(true);
    expect(palavras.slice(1).every((palavra, indice) =>
      palavras.slice(0, indice + 1).some((outra) =>
        [...palavra].some((letra) => outra.includes(letra)),
      ),
    )).toBe(true);
  });

  it('seleciona a quantidade correta de palavras únicas para o caça-palavras', () => {
    const palavras = selecionarPalavrasCacaPalavras('natureza', 'Difícil');
    expect(palavras).toHaveLength(12);
    expect(new Set(palavras).size).toBe(12);
  });
});
