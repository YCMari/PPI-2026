import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ContextoApi } from './contexto-api';

describe('API de vocabulário', () => {
  let api: ContextoApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(ContextoApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('valida o palpite do Termo no backend antes de contabilizá-lo', async () => {
    const resposta = api.validarPalpite('arvore', ['CASAS']);
    const requisicao = http.expectOne('/api/vocabulario/validar');
    expect(requisicao.request.method).toBe('POST');
    expect(requisicao.request.body).toEqual({
      word: 'arvore',
      attempts: ['CASAS'],
      game: 'termo',
    });
    requisicao.flush({ valid: true, word: 'árvore' });
    await expect(resposta).resolves.toEqual({ valid: true, word: 'árvore' });
  });

  it('solicita desafio e avaliação Contexto ao backend', async () => {
    const desafio = api.obterDesafioContexto('Fácil', '2026-12-07');
    const requisicaoContexto = http.expectOne('/api/contexto/desafio');
    expect(requisicaoContexto.request.body).toEqual({ difficulty: 'Fácil', date: '2026-12-07' });
    requisicaoContexto.flush({ data: '2026-12-07', enunciado: 'Enunciado', dica: 'Pista' });
    await expect(desafio).resolves.toEqual({ data: '2026-12-07', enunciado: 'Enunciado', dica: 'Pista' });

    const avaliacao = api.avaliarPalpiteContexto('arvore', [], 'Fácil', '2026-12-07');
    const requisicaoAvaliacao = http.expectOne('/api/contexto/palpite');
    expect(requisicaoAvaliacao.request.body).toEqual({
      word: 'arvore',
      attempts: [],
      difficulty: 'Fácil',
      date: '2026-12-07',
    });
    requisicaoAvaliacao.flush({ valid: true, won: false, proximity: 25 });
    await expect(avaliacao).resolves.toMatchObject({ valid: true, proximity: 25 });
  });

  it('solicita desafios de vocabulário e palavras temáticas pela API', async () => {
    const palavra = api.obterPalavraDesafio('termo', 'Médio');
    const requisicaoPalavra = http.expectOne('/api/vocabulario/desafio');
    expect(requisicaoPalavra.request.body).toEqual({ game: 'termo', difficulty: 'Médio' });
    requisicaoPalavra.flush({ word: 'MENTE' });
    await expect(palavra).resolves.toBe('MENTE');

    const anagramas = api.obterPalavrasAnagramas('Médio');
    const requisicaoAnagramas = http.expectOne('/api/vocabulario/desafio');
    expect(requisicaoAnagramas.request.body).toEqual({ game: 'anagramas', difficulty: 'Médio' });
    requisicaoAnagramas.flush({ words: ['LIVRO', 'FLOR', 'GATO', 'CASA'] });
    await expect(anagramas).resolves.toEqual(['LIVRO', 'FLOR', 'GATO', 'CASA']);

    const palavras = api.obterPalavrasCacaPalavras('natureza', 'Fácil');
    const requisicaoTema = http.expectOne('/api/caca-palavras/palavras');
    expect(requisicaoTema.request.body).toEqual({ theme: 'natureza', difficulty: 'Fácil' });
    requisicaoTema.flush({ words: ['GATO', 'FLOR'] });
    await expect(palavras).resolves.toEqual(['GATO', 'FLOR']);
  });
});
