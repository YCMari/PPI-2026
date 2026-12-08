import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { Dificuldade } from '../dados-jogos';

export type JogoDesafioVocabulario = 'termo' | 'forca';

export interface DesafioForca {
  word: string;
  category: string;
  clue: string;
}

export interface ValidacaoPalpiteContexto {
  valid: boolean;
  word?: string;
  reason?: 'vazia' | 'formato' | 'inexistente' | 'proibida' | 'duplicada' | 'tamanho';
  message?: string;
  won?: boolean;
  proximity?: number;
  hint?: string | null;
  correctWord?: string;
  mode?: 'demonstracao';
}

@Injectable({ providedIn: 'root' })
export class ContextoApi {
  private readonly http = inject(HttpClient);

  validarPalpite(word: string, attempts: string[]): Promise<ValidacaoPalpiteContexto> {
    return firstValueFrom(this.http.post<ValidacaoPalpiteContexto>('/api/vocabulario/validar', {
      word,
      attempts,
      game: 'termo',
    }));
  }

  obterDesafioContexto(
    difficulty: Dificuldade,
    date: string,
  ): Promise<{ data: string; enunciado: string; dica: string }> {
    return firstValueFrom(this.http.post<{ data: string; enunciado: string; dica: string }>('/api/contexto/desafio', {
      difficulty,
      date,
    }));
  }

  avaliarPalpiteContexto(
    word: string,
    attempts: string[],
    difficulty: Dificuldade,
    date: string,
  ): Promise<ValidacaoPalpiteContexto> {
    return firstValueFrom(this.http.post<ValidacaoPalpiteContexto>('/api/contexto/palpite', {
      word,
      attempts,
      difficulty,
      date,
    }));
  }

  obterPalavraDesafio(game: JogoDesafioVocabulario, difficulty: Dificuldade): Promise<string> {
    return firstValueFrom(this.http.post<{ word: string }>('/api/vocabulario/desafio', {
      game,
      difficulty,
    })).then(({ word }) => word);
  }

  obterDesafioForca(
    difficulty: Dificuldade,
    category: string,
    usedWords: string[],
  ): Promise<DesafioForca> {
    return firstValueFrom(this.http.post<DesafioForca>('/api/vocabulario/desafio', {
      game: 'forca',
      difficulty,
      category,
      usedWords,
    }));
  }

  obterPalavrasAnagramas(difficulty: Dificuldade): Promise<string[]> {
    return firstValueFrom(this.http.post<{ words: string[] }>('/api/vocabulario/desafio', {
      game: 'anagramas',
      difficulty,
    })).then(({ words }) => words);
  }

  obterPalavrasCacaPalavras(theme: string, difficulty: Dificuldade): Promise<string[]> {
    return firstValueFrom(this.http.post<{ words: string[] }>('/api/caca-palavras/palavras', {
      theme,
      difficulty,
    })).then(({ words }) => words);
  }
}
