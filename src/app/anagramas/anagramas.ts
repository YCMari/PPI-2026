import { ChangeDetectorRef, Component, HostListener, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ControlesPartida } from '../controles-partida/controles-partida';
import { ContextoApi } from '../contexto/contexto-api';
import { PaginaJogos } from '../pagina-jogos/pagina-jogos';

interface PosicionamentoAnagrama {
  palavra: string;
  linha: number;
  coluna: number;
  vertical: boolean;
  cor: string;
}

@Component({
  selector: 'app-anagramas',
  standalone: true,
  imports: [FormsModule, ControlesPartida],
  templateUrl: './anagramas.html',
  styleUrl: './anagramas.scss',
})
export class Anagramas extends PaginaJogos {
  private readonly anagramasApi = inject(ContextoApi);
  private readonly deteccaoMudancasAnagramas = inject(ChangeDetectorRef);
  private requisicaoAnagrama = 0;
  palavrasAnagrama: string[] = [];
  palavrasEncontradas: string[] = [];
  gradeAnagrama: string[][] = [];
  posicionamentos: PosicionamentoAnagrama[] = [];
  linhasGrade = 0;
  colunasGrade = 0;
  pistasRestantes = 0;
  pistasReveladas = new Set<string>();
  readonly coresPalavras = ['#6f42c1', '#1689c7', '#ed5f8b', '#ef923e', '#25a06f', '#7856d8', '#d66a54'];

  override async iniciarRodada(): Promise<void> {
    const inicializacao = super.iniciarRodada();
    if (this.jogoSelecionado()?.id !== 'anagramas') {
      await inicializacao;
      return;
    }
    const requisicao = ++this.requisicaoAnagrama;
    this.carregandoDesafio = true;
    await inicializacao;
    try {
      const palavras = await this.anagramasApi.obterPalavrasAnagramas(this.dificuldade);
      if (requisicao !== this.requisicaoAnagrama) return;
      if (!Array.isArray(palavras) || palavras.length !== 4
        || !palavras.every((palavra) => typeof palavra === 'string' && palavra.trim().length > 0)
        || new Set(palavras).size !== palavras.length) {
        throw new Error('Resposta inválida da API de vocabulário.');
      }
      this.prepararPainelAnagrama(palavras);
      this.iniciada = true;
      this.iniciarCronometro();
    } catch (erro: unknown) {
      console.error('Falha ao carregar as palavras de Anagramas.', erro);
      if (requisicao === this.requisicaoAnagrama) {
        this.retorno = 'Não foi possível carregar o vocabulário. Verifique a conexão e tente novamente.';
      }
    } finally {
      if (requisicao === this.requisicaoAnagrama) {
        this.carregandoDesafio = false;
        this.deteccaoMudancasAnagramas.markForCheck();
      }
    }
  }

  override voltarParaInicio(): void {
    this.requisicaoAnagrama += 1;
    super.voltarParaInicio();
  }

  override ngOnDestroy(): void {
    this.requisicaoAnagrama += 1;
    super.ngOnDestroy();
  }

  confirmarAnagrama(): void {
    if (this.pausada || this.finalizada) return;
    const palpite = this.respostaAtualAnagrama();
    if (!palpite) return;
    this.tentativas += 1;
    if (this.palavrasEncontradas.includes(palpite)) {
      this.retorno = 'Essa palavra já foi descoberta.';
      this.limparRespostaAnagrama();
      return;
    }
    if (!this.palavrasAnagrama.includes(palpite)) {
      this.retorno = 'Essa combinação ainda não completa uma palavra do tabuleiro.';
      this.limparRespostaAnagrama();
      return;
    }
    this.palavrasEncontradas = [...this.palavrasEncontradas, palpite];
    this.retorno = `Muito bem! Você encontrou ${palpite}.`;
    this.limparRespostaAnagrama();
    if (this.palavrasEncontradas.length === this.palavrasAnagrama.length) {
      this.concluirRodada(true, 'Tabuleiro completo! Todas as palavras foram descobertas.');
    }
  }

  removerLetraAnagrama(indice: number): void {
    if (this.pausada || this.finalizada) return;
    const posicao = this.selecaoAnagrama().indexOf(indice);
    if (posicao < 0) return;
    this.selecaoAnagrama.update((selecionadas) => selecionadas.filter((_, item) => item !== posicao));
    this.resposta = this.respostaAtualAnagrama();
  }

  embaralharAnagrama(): void {
    if (this.pausada || this.finalizada) return;
    this.letrasAnagrama.set(this.embaralharLocal([...this.letrasAnagrama()]));
    this.limparRespostaAnagrama();
  }

  revelarPista(): void {
    if (this.pausada || this.finalizada || this.pistasRestantes <= 0) return;
    for (const posicionamento of this.posicionamentos) {
      if (this.palavrasEncontradas.includes(posicionamento.palavra)) continue;
      for (let indice = 0; indice < posicionamento.palavra.length; indice += 1) {
        const linha = posicionamento.linha + (posicionamento.vertical ? indice : 0);
        const coluna = posicionamento.coluna + (posicionamento.vertical ? 0 : indice);
        const chave = `${linha}-${coluna}`;
        if (!this.pistasReveladas.has(chave)) {
          this.pistasReveladas = new Set([...this.pistasReveladas, chave]);
          this.pistasRestantes -= 1;
          this.retorno = `Dica: uma letra de ${posicionamento.palavra} foi revelada.`;
          return;
        }
      }
    }
  }

  palavraEncontrada(palavra: string): boolean {
    return this.palavrasEncontradas.includes(palavra);
  }

  progressoAnagrama(): number {
    return this.palavrasAnagrama.length
      ? Math.round(this.palavrasEncontradas.length / this.palavrasAnagrama.length * 100)
      : 0;
  }

  celulaVisivel(linha: number, coluna: number): string {
    if (this.pistasReveladas.has(`${linha}-${coluna}`)) return this.gradeAnagrama[linha]?.[coluna] ?? '';
    for (const posicionamento of this.posicionamentos) {
      if (!this.palavrasEncontradas.includes(posicionamento.palavra)) continue;
      for (let indice = 0; indice < posicionamento.palavra.length; indice += 1) {
        const r = posicionamento.linha + (posicionamento.vertical ? indice : 0);
        const c = posicionamento.coluna + (posicionamento.vertical ? 0 : indice);
        if (r === linha && c === coluna) return posicionamento.palavra[indice]!;
      }
    }
    return '';
  }

  corCelula(linha: number, coluna: number): string {
    for (const posicionamento of this.posicionamentos) {
      if (!this.palavrasEncontradas.includes(posicionamento.palavra)) continue;
      for (let indice = 0; indice < posicionamento.palavra.length; indice += 1) {
        const r = posicionamento.linha + (posicionamento.vertical ? indice : 0);
        const c = posicionamento.coluna + (posicionamento.vertical ? 0 : indice);
        if (r === linha && c === coluna) return posicionamento.cor;
      }
    }
    return '';
  }

  corPalavra(palavra: string): string {
    return this.posicionamentos.find((item) => item.palavra === palavra)?.cor ?? '#6f42c1';
  }

  @HostListener('window:keydown', ['$event'])
  aoDigitar(evento: KeyboardEvent): void {
    if (!this.iniciada || this.pausada || this.finalizada) return;
    const alvo = evento.target as HTMLElement | null;
    if (alvo?.tagName === 'INPUT' || alvo?.tagName === 'SELECT') return;
    if (/^\p{L}$/u.test(evento.key)) {
      const letra = this.normalizarLetra(evento.key);
      const indice = this.letrasAnagrama().findIndex((item, posicao) =>
        this.normalizarLetra(item) === letra && !this.selecaoAnagrama().includes(posicao));
      if (indice >= 0) this.selecionarLetraAnagrama(indice);
    }
    if (evento.key === 'Backspace') this.desfazerLetraAnagrama();
    if (evento.key === 'Enter') this.confirmarAnagrama();
  }

  private limparRespostaAnagrama(): void {
    this.selecaoAnagrama.set([]);
    this.resposta = '';
  }

  private normalizarLetra(letra: string): string {
    return letra.normalize('NFD').replace(/\p{M}/gu, '').toLocaleUpperCase('pt-BR');
  }

  private prepararPainelAnagrama(palavras: string[]): void {
    this.palavrasEncontradas = [];
    this.pistasReveladas = new Set<string>();
    this.pistasRestantes = this.dificuldade === 'Fácil' ? 3 : this.dificuldade === 'Médio' ? 2 : 1;
    this.palavrasAnagrama = [...palavras];
    this.posicionamentos = this.criarPosicionamentos(this.palavrasAnagrama);
    this.gradeAnagrama = this.criarGrade();
    this.letrasAnagrama.set(this.embaralharLocal(this.palavrasAnagrama.join('').split('')));
    this.selecaoAnagrama.set([]);
    this.resposta = '';
  }

  private criarPosicionamentos(palavras: string[]): PosicionamentoAnagrama[] {
    const tamanho = 15;
    const grade = Array.from({ length: tamanho }, () => Array<string>(tamanho).fill(''));
    const resultado: PosicionamentoAnagrama[] = [];
    const ordenadas = [...palavras].sort((a, b) => b.length - a.length);

    ordenadas.forEach((palavra, indice) => {
      let melhor: { linha: number; coluna: number; vertical: boolean } | null = null;
      if (indice === 0) {
        melhor = { linha: 7, coluna: Math.floor((tamanho - palavra.length) / 2), vertical: false };
      } else {
        for (const existente of resultado) {
          for (let i = 0; i < palavra.length; i += 1) {
            for (let j = 0; j < existente.palavra.length; j += 1) {
              if (palavra[i] !== existente.palavra[j]) continue;
              const linhaBase = existente.linha + (existente.vertical ? j : 0);
              const colunaBase = existente.coluna + (existente.vertical ? 0 : j);
              const candidato = existente.vertical
                ? { linha: linhaBase - i, coluna: colunaBase, vertical: false }
                : { linha: linhaBase, coluna: colunaBase - i, vertical: true };
              if (this.posicaoValida(candidato.linha, candidato.coluna, palavra, candidato.vertical, tamanho, grade)) {
                melhor ??= candidato;
              }
            }
          }
        }
        if (!melhor) {
          melhor = this.encontrarPosicaoDisponivel(palavra, tamanho, grade);
        }
      }
      if (!melhor) throw new Error('Não foi possível posicionar todas as palavras no tabuleiro.');

      const item: PosicionamentoAnagrama = {
        palavra,
        linha: melhor.linha,
        coluna: melhor.coluna,
        vertical: melhor.vertical,
        cor: this.coresPalavras[indice % this.coresPalavras.length]!,
      };
      for (let i = 0; i < palavra.length; i += 1) {
        const r = item.linha + (item.vertical ? i : 0);
        const c = item.coluna + (item.vertical ? 0 : i);
        grade[r]![c] = palavra[i]!;
      }
      resultado.push(item);
    });

    let linhaMin = tamanho, linhaMax = 0, colunaMin = tamanho, colunaMax = 0;
    resultado.forEach((item) => {
      for (let i = 0; i < item.palavra.length; i += 1) {
        const r = item.linha + (item.vertical ? i : 0);
        const c = item.coluna + (item.vertical ? 0 : i);
        linhaMin = Math.min(linhaMin, r); linhaMax = Math.max(linhaMax, r);
        colunaMin = Math.min(colunaMin, c); colunaMax = Math.max(colunaMax, c);
      }
    });
    this.linhasGrade = Math.max(3, linhaMax - linhaMin + 1);
    this.colunasGrade = Math.max(3, colunaMax - colunaMin + 1);
    this.posicionamentos = resultado.map((item) => ({
      ...item,
      linha: item.linha - linhaMin,
      coluna: item.coluna - colunaMin,
    }));
    this.gradeAnagrama = Array.from({ length: this.linhasGrade }, (_, r) =>
      Array.from({ length: this.colunasGrade }, (_, c) => {
        for (const item of this.posicionamentos) {
          for (let i = 0; i < item.palavra.length; i += 1) {
            const rr = item.linha + (item.vertical ? i : 0);
            const cc = item.coluna + (item.vertical ? 0 : i);
            if (rr === r && cc === c) return item.palavra[i]!;
          }
        }
        return '';
      }),
    );
    return this.posicionamentos;
  }

  private criarGrade(): string[][] {
    return this.gradeAnagrama;
  }

  private encontrarPosicaoDisponivel(
    palavra: string,
    tamanho: number,
    grade: string[][],
  ): { linha: number; coluna: number; vertical: boolean } | null {
    for (const vertical of [false, true]) {
      for (let linha = 0; linha < tamanho; linha += 1) {
        for (let coluna = 0; coluna < tamanho; coluna += 1) {
          if (this.posicaoValida(linha, coluna, palavra, vertical, tamanho, grade)) {
            return { linha, coluna, vertical };
          }
        }
      }
    }
    return null;
  }

  private posicaoValida(linha: number, coluna: number, palavra: string, vertical: boolean, tamanho: number, grade: string[][]): boolean {
    if (linha < 0 || coluna < 0) return false;
    if (vertical && linha + palavra.length > tamanho) return false;
    if (!vertical && coluna + palavra.length > tamanho) return false;
    for (let i = 0; i < palavra.length; i += 1) {
      const r = linha + (vertical ? i : 0);
      const c = coluna + (vertical ? 0 : i);
      if (grade[r]?.[c] && grade[r]![c] !== palavra[i]) return false;
    }
    return true;
  }

  private embaralharLocal<T>(itens: T[]): T[] {
    const copia = [...itens];
    for (let i = copia.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [copia[i], copia[j]] = [copia[j]!, copia[i]!];
    }
    return copia;
  }
}
