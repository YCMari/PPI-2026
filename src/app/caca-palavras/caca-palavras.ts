import { HttpErrorResponse } from '@angular/common/http';
import { Component, ElementRef, EventEmitter, HostListener, inject, OnDestroy, Output, ViewChild, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ControlesPartida } from '../controles-partida/controles-partida';
import { ContextoApi } from '../contexto/contexto-api';
import type { Dificuldade } from '../dados-jogos';
import { registrarResultado } from '../armazenamento-local';

interface Tema {
  id: string;
  nome: string;
}

interface PalavraDesafio {
  palavra: string;
  celulas: number[];
}

interface PalavraEncontrada extends PalavraDesafio {
  cor: string;
}

interface Nivel {
  tamanho: number;
  quantidadePalavras: number;
  direcoes: Array<[number, number]>;
}

interface CandidatoPosicionamento extends PalavraDesafio {}

const TEMAS: Tema[] = [
  { id: 'animais', nome: 'Animais' },
  { id: 'alimentos', nome: 'Frutas e alimentos' },
  { id: 'natureza', nome: 'Natureza' },
  { id: 'profissoes', nome: 'Profissões' },
  { id: 'tecnologia', nome: 'Tecnologia' },
  { id: 'ciencias', nome: 'Ciências' },
  { id: 'geografia', nome: 'Geografia' },
  { id: 'cultura', nome: 'Cultura geral' },
  { id: 'cotidiano', nome: 'Objetos do cotidiano' },
];

const FACIL: Nivel = { tamanho: 8, quantidadePalavras: 5, direcoes: [[0, 1], [1, 0]] };
const TODAS_DIRECOES: Array<[number, number]> = [
  [0, 1], [0, -1], [1, 0], [-1, 0],
  [1, 1], [1, -1], [-1, 1], [-1, -1],
];
const NIVEIS: Record<Dificuldade, Nivel> = {
  Fácil: FACIL,
  Médio: { tamanho: 12, quantidadePalavras: 8, direcoes: TODAS_DIRECOES },
  Difícil: { tamanho: 15, quantidadePalavras: 12, direcoes: TODAS_DIRECOES },
};
const CORES_ENCONTRADAS = ['#8050e8', '#e04f83', '#168f81', '#d98218', '#3679dc', '#b24ec6', '#518c36', '#d54e44', '#2782a4', '#987020', '#c14f9c', '#5a65c9'];

@Component({
  selector: 'app-caca-palavras',
  imports: [FormsModule, ControlesPartida],
  templateUrl: './caca-palavras.html',
  styleUrl: './caca-palavras.scss',
})
export class CacaPalavras implements OnDestroy {
  @Output() readonly sair = new EventEmitter<void>();
  @ViewChild('tabuleiro') private tabuleiro?: ElementRef<HTMLElement>;
  private readonly roteador = inject(Router, { optional: true });
  private readonly vocabularioApi = inject(ContextoApi);

  readonly temas = TEMAS;
  readonly carregando = signal(false);
  readonly dificuldade = signal<Dificuldade>('Fácil');
  readonly idTema = signal('animais');
  readonly cronometroAtivo = signal(false);
  readonly iniciada = signal(false);
  readonly pausada = signal(false);
  readonly concluida = signal(false);
  readonly letrasTabuleiro = signal<string[]>([]);
  readonly palavrasDesafio = signal<PalavraDesafio[]>([]);
  readonly palavrasEncontradas = signal<PalavraEncontrada[]>([]);
  readonly selecao = signal<number[]>([]);
  readonly selecaoInvalida = signal<number[]>([]);
  readonly mensagem = signal('');
  readonly segundos = signal(0);
  readonly pontuacao = signal(0);
  readonly progresso = () => this.palavrasDesafio().length
    ? Math.round(this.palavrasEncontradas().length / this.palavrasDesafio().length * 100)
    : 0;
  readonly temaAtual = () => this.temas.find((tema) => tema.id === this.idTema()) ?? this.temas[0];
  readonly tamanhoTabuleiro = () => NIVEIS[this.dificuldade()].tamanho;
  readonly larguraLinha = () => Math.min(80, Math.round(680 / this.tamanhoTabuleiro()));
  readonly tempoFormatado = () => `${String(Math.floor(this.segundos() / 60)).padStart(2, '0')}:${String(this.segundos() % 60).padStart(2, '0')}`;
  private celulaAncora: number | null = null;
  private idPonteiro: number | null = null;
  private inicioPonteiro: number | null = null;
  private cliquePonteiroPendente = false;
  private temporizador?: ReturnType<typeof setInterval>;
  private temporizadorSelecaoInvalida?: ReturnType<typeof setTimeout>;
  private requisicaoDesafio = 0;

  ngOnDestroy(): void {
    this.requisicaoDesafio += 1;
    this.pararCronometro();
    if (this.temporizadorSelecaoInvalida) clearTimeout(this.temporizadorSelecaoInvalida);
  }

  async iniciarJogo(): Promise<void> {
    this.pararCronometro();
    const requisicao = ++this.requisicaoDesafio;
    if (this.temporizadorSelecaoInvalida) clearTimeout(this.temporizadorSelecaoInvalida);
    this.segundos.set(0);
    this.pontuacao.set(0);
    this.mensagem.set('');
    this.pausada.set(false);
    this.concluida.set(false);
    this.celulaAncora = null;
    this.idPonteiro = null;
    this.inicioPonteiro = null;
    this.cliquePonteiroPendente = false;
    this.selecao.set([]);
    this.selecaoInvalida.set([]);
    this.palavrasEncontradas.set([]);
    this.iniciada.set(false);
    this.letrasTabuleiro.set([]);
    this.palavrasDesafio.set([]);

    const nivel = NIVEIS[this.dificuldade()];
    this.carregando.set(true);
    let palavras: string[];
    try {
      palavras = await this.vocabularioApi.obterPalavrasCacaPalavras(this.idTema(), this.dificuldade());
    } catch (erro: unknown) {
      if (!(erro instanceof HttpErrorResponse)) throw erro;
      console.error('Falha ao carregar as palavras do caça-palavras.', erro);
      if (requisicao === this.requisicaoDesafio) {
        this.mensagem.set('Não foi possível carregar as palavras. Verifique a conexão e tente novamente.');
        this.carregando.set(false);
      }
      return;
    }
    if (requisicao !== this.requisicaoDesafio) return;
    this.carregando.set(false);
    const selecionadas = [...new Set(palavras.map((palavra) => this.normalizarTexto(palavra)))]
      .filter((palavra) => palavra.length >= 3 && palavra.length <= nivel.tamanho)
      .slice(0, nivel.quantidadePalavras);
    if (selecionadas.length !== nivel.quantidadePalavras) {
      this.mensagem.set('Não há palavras suficientes para este tabuleiro. Tente outro tema ou nível.');
      return;
    }
    const desafio = this.gerarDesafio(selecionadas, nivel);
    this.letrasTabuleiro.set(desafio.letras);
    this.palavrasDesafio.set(desafio.palavras);
    this.iniciada.set(true);
    if (this.cronometroAtivo()) this.iniciarCronometro();
  }

  sairDoJogo(): void {
    this.pararCronometro();
    void this.roteador?.navigate(['/jogos']);
    this.sair.emit();
  }

  voltarParaInicio(): void {
    this.requisicaoDesafio += 1;
    this.carregando.set(false);
    this.pararCronometro();
    if (this.temporizadorSelecaoInvalida) clearTimeout(this.temporizadorSelecaoInvalida);
    this.temporizadorSelecaoInvalida = undefined;
    this.iniciada.set(false);
    this.pausada.set(false);
    this.concluida.set(false);
    this.segundos.set(0);
    this.pontuacao.set(0);
    this.mensagem.set('');
    this.letrasTabuleiro.set([]);
    this.palavrasDesafio.set([]);
    this.palavrasEncontradas.set([]);
    this.selecao.set([]);
    this.selecaoInvalida.set([]);
    this.celulaAncora = null;
    this.idPonteiro = null;
    this.inicioPonteiro = null;
    this.cliquePonteiroPendente = false;
  }

  alternarPausa(): void {
    if (!this.iniciada() || this.concluida()) return;
    if (this.pausada()) {
      this.pausada.set(false);
      if (this.cronometroAtivo()) this.iniciarCronometro();
    } else {
      this.pausada.set(true);
      this.pararCronometro();
      this.selecao.set([]);
      this.celulaAncora = null;
    }
  }

  aoPressionarPonteiro(evento: PointerEvent, indice: number): void {
    if (this.pausada() || this.concluida() || this.idPonteiro !== null) return;
    evento.preventDefault();
    this.idPonteiro = evento.pointerId;
    this.cliquePonteiroPendente = true;
    this.inicioPonteiro = this.celulaAncora ?? indice;
    this.selecao.set(this.celulasEntre(this.inicioPonteiro, indice));
  }

  aoSelecionarPeloTeclado(evento: MouseEvent, indice: number): void {
    if (this.cliquePonteiroPendente) {
      this.cliquePonteiroPendente = false;
      return;
    }
    if (evento.detail !== 0 || this.pausada() || this.concluida()) return;
    if (this.celulaAncora === null) {
      this.celulaAncora = indice;
      this.selecao.set([indice]);
      return;
    }
    this.selecao.set(this.celulasEntre(this.celulaAncora, indice));
    this.validarSelecao();
    this.celulaAncora = null;
  }

  @HostListener('document:pointermove', ['$event'])
  aoMoverPonteiro(evento: PointerEvent): void {
    if (this.idPonteiro !== evento.pointerId || this.inicioPonteiro === null) return;
    const alvo = document.elementFromPoint?.(evento.clientX, evento.clientY);
    const celula = alvo?.closest<HTMLElement>('[data-indice-celula]');
    const indice = Number(celula?.dataset['indiceCelula']);
    if (celula && Number.isInteger(indice)) this.selecao.set(this.celulasEntre(this.inicioPonteiro, indice));
  }

  @HostListener('document:pointerup', ['$event'])
  aoSoltarPonteiro(evento: PointerEvent): void {
    if (this.idPonteiro !== evento.pointerId || this.inicioPonteiro === null) return;
    if (this.selecao().length > 1) {
      this.validarSelecao();
      this.celulaAncora = null;
    } else {
      this.celulaAncora = this.inicioPonteiro;
    }
    this.idPonteiro = null;
    this.inicioPonteiro = null;
    setTimeout(() => { this.cliquePonteiroPendente = false; }, 0);
  }

  pontosSvg(celulas: number[]): string {
    const tamanho = this.tamanhoTabuleiro();
    return celulas.map((celula) => {
      const linha = Math.floor(celula / tamanho);
      const coluna = celula % tamanho;
      const x = ((coluna + 0.5) * 1000) / tamanho;
      const y = ((linha + 0.5) * 1000) / tamanho;
      return `${x},${y}`;
    }).join(' ');
  }

  corCelula(indice: number): string | null {
    return this.palavrasEncontradas().find((palavra) => palavra.celulas.includes(indice))?.cor ?? null;
  }

  rotuloCelula(letra: string, indice: number): string {
    const tamanho = this.tamanhoTabuleiro();
    return `Letra ${letra}, linha ${Math.floor(indice / tamanho) + 1}, coluna ${indice % tamanho + 1}`;
  }

  private validarSelecao(): void {
    const selecionadas = this.selecao();
    if (selecionadas.length < 2) {
      this.selecao.set([]);
      return;
    }
    const encontrado = this.palavrasDesafio().find((palavra) =>
      this.mesmasCelulas(palavra.celulas, selecionadas) || this.mesmasCelulas(palavra.celulas, [...selecionadas].reverse()),
    );
    if (!encontrado) {
      this.selecaoInvalida.set(selecionadas);
      this.mensagem.set('Essa sequência não corresponde a uma palavra da lista.');
      if (this.temporizadorSelecaoInvalida) clearTimeout(this.temporizadorSelecaoInvalida);
      this.temporizadorSelecaoInvalida = setTimeout(() => {
        this.selecaoInvalida.set([]);
        this.selecao.set([]);
        this.mensagem.set('');
      }, 750);
      return;
    }
    if (this.palavrasEncontradas().some((palavra) => palavra.palavra === encontrado.palavra)) {
      this.mensagem.set('Essa palavra já foi encontrada!');
      this.selecao.set([]);
      return;
    }
    const novaPalavra = { ...encontrado, cor: CORES_ENCONTRADAS[this.palavrasEncontradas().length % CORES_ENCONTRADAS.length] };
    this.palavrasEncontradas.update((palavras) => [...palavras, novaPalavra]);
    this.selecao.set([]);
    this.mensagem.set(`Boa! ${encontrado.palavra} encontrada.`);
    const bonus = this.dificuldade() === 'Difícil' ? 30 : this.dificuldade() === 'Médio' ? 20 : 10;
    this.pontuacao.update((pontuacao) => pontuacao + Math.max(10, bonus + 100 - this.segundos()));
    if (this.palavrasEncontradas().length === this.palavrasDesafio().length) {
      this.concluida.set(true);
      this.pararCronometro();
      this.mensagem.set('Parabéns! Você encontrou todas as palavras.');
      this.salvarResultado();
    }
  }

  private celulasEntre(inicio: number, end: number): number[] {
    const tamanho = this.tamanhoTabuleiro();
    const linhaInicial = Math.floor(inicio / tamanho);
    const colunaInicial = inicio % tamanho;
    const linhaFinal = Math.floor(end / tamanho);
    const colunaFinal = end % tamanho;
    const variacaoLinha = linhaFinal - linhaInicial;
    const variacaoColuna = colunaFinal - colunaInicial;
    if (variacaoLinha !== 0 && variacaoColuna !== 0 && Math.abs(variacaoLinha) !== Math.abs(variacaoColuna)) return [inicio];
    const passoLinha = Math.sign(variacaoLinha);
    const passoColuna = Math.sign(variacaoColuna);
    const quantidade = Math.max(Math.abs(variacaoLinha), Math.abs(variacaoColuna));
    return Array.from({ length: quantidade + 1 }, (_, passo) =>
      (linhaInicial + passoLinha * passo) * tamanho + colunaInicial + passoColuna * passo,
    );
  }

  private gerarDesafio(palavras: string[], nivel: Nivel): { letras: string[]; palavras: PalavraDesafio[] } {
    const ordenadas = [...palavras].sort((a, b) => b.length - a.length);
    let tentativasRestantes = 50000;

    const posicionar = (indicePalavra: number, grade: string[], posicionamentos: PalavraDesafio[]): PalavraDesafio[] | null => {
      if (indicePalavra === ordenadas.length) return posicionamentos;
      const palavra = ordenadas[indicePalavra];
      if (!palavra) return null;
      const candidatos = this.embaralhar(this.obterCandidatos(palavra, nivel));
      for (const candidato of candidatos) {
        if (--tentativasRestantes <= 0) return null;
        if (candidato.celulas.some((celula, indice) => {
          const atual = grade[celula];
          return atual !== '' && atual !== palavra[indice];
        })) continue;
        const proximaGrade = [...grade];
        candidato.celulas.forEach((celula, indice) => { proximaGrade[celula] = palavra[indice] ?? ''; });
        const resultado = posicionar(indicePalavra + 1, proximaGrade, [...posicionamentos, candidato]);
        if (resultado) return resultado;
      }
      return null;
    };

    let posicionamentos = posicionar(0, Array(nivel.tamanho * nivel.tamanho).fill(''), []);
    if (!posicionamentos) {
      posicionamentos = ordenadas.map((palavra, linha) => ({
        palavra,
        celulas: Array.from({ length: palavra.length }, (_, coluna) => linha * nivel.tamanho + coluna),
      }));
    }
    const letras = Array(nivel.tamanho * nivel.tamanho).fill('');
    posicionamentos.forEach(({ palavra, celulas }) => celulas.forEach((celula, indice) => { letras[celula] = palavra[indice] ?? ''; }));
    const alfabeto = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const preenchidas = letras.map((letra) => letra || alfabeto[Math.floor(Math.random() * alfabeto.length)] || 'A');
    return { letras: preenchidas, palavras: posicionamentos };
  }

  private obterCandidatos(palavra: string, nivel: Nivel): CandidatoPosicionamento[] {
    const candidatos: CandidatoPosicionamento[] = [];
    for (let linha = 0; linha < nivel.tamanho; linha += 1) {
      for (let coluna = 0; coluna < nivel.tamanho; coluna += 1) {
        for (const [passoLinha, passoColuna] of nivel.direcoes) {
          const linhaFinal = linha + (palavra.length - 1) * passoLinha;
          const colunaFinal = coluna + (palavra.length - 1) * passoColuna;
          if (linhaFinal < 0 || linhaFinal >= nivel.tamanho || colunaFinal < 0 || colunaFinal >= nivel.tamanho) continue;
          const celulas = Array.from({ length: palavra.length }, (_, indice) =>
            (linha + indice * passoLinha) * nivel.tamanho + coluna + indice * passoColuna,
          );
          candidatos.push({ palavra, celulas });
        }
      }
    }
    return candidatos;
  }

  private mesmasCelulas(primeiro: number[], segundo: number[]): boolean {
    return primeiro.length === segundo.length && primeiro.every((celula, indice) => celula === segundo[indice]);
  }

  private normalizarTexto(palavra: string): string {
    return palavra.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleUpperCase('pt-BR');
  }

  private embaralhar<T>(valores: T[]): T[] {
    const embaralhados = [...valores];
    for (let indice = embaralhados.length - 1; indice > 0; indice -= 1) {
      const troca = Math.floor(Math.random() * (indice + 1));
      [embaralhados[indice], embaralhados[troca]] = [embaralhados[troca]!, embaralhados[indice]!];
    }
    return embaralhados;
  }

  private iniciarCronometro(): void {
    this.pararCronometro();
    this.temporizador = setInterval(() => this.segundos.update((segundos) => segundos + 1), 1000);
  }

  private pararCronometro(): void {
    if (this.temporizador) clearInterval(this.temporizador);
    this.temporizador = undefined;
  }

  private salvarResultado(): void {
    registrarResultado({
      titulo: 'Caça-palavras',
      pontuacao: this.pontuacao(),
      precisao: 100,
      data: new Date().toLocaleDateString('pt-BR'),
      duracao: this.cronometroAtivo() ? this.tempoFormatado() : '—',
    });
  }
}
