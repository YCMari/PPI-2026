import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectorRef, Component, computed, inject, OnDestroy, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { JOGOS, CATEGORIAS_JOGOS, type Dificuldade, type Jogo } from '../dados-jogos';
import { ContextoApi } from '../contexto/contexto-api';
import { carregarHistoricoContexto, salvarHistoricoContexto, type PalpiteContextoSalvo } from '../contexto/contexto-historico';
import {
  carregarPreferenciasJogos,
  carregarProgresso,
  registrarResultado,
  salvarPreferenciasJogos,
} from '../armazenamento-local';

const DATAS_DESAFIOS_CONTEXTO = Array.from({ length: 30 }, (_, indice) => {
  const data = new Date();
  data.setUTCDate(data.getUTCDate() - indice);
  return data.toISOString().slice(0, 10);
});

interface CartaMemoria {
  icone: string;
  par: number;
  virada: boolean;
  combinada: boolean;
}

interface DesafioContexto {
  enunciado: string;
  dicas: string[];
}

export type PalpiteContexto = PalpiteContextoSalvo;

interface DesafioSequencia {
  valores: number[];
  resposta: number;
  regra: string;
  dica: string;
}

type ModoJogoCerebral = 'classico' | 'tempo' | 'infinito' | 'precisao' | 'sequencia' | 'desafio' | 'categorias';

interface RespostaHistorica {
  enunciado: string;
  resposta: string;
  correta: boolean;
}

interface EstatisticaOperacao {
  tipo: string;
  tentativas: number;
  acertos: number;
}

@Component({
  selector: 'app-pagina-jogos',
  imports: [FormsModule],
  templateUrl: './pagina-jogos.html',
  styleUrl: './pagina-jogos.scss',
})
export class PaginaJogos implements OnDestroy {
  private readonly rota = inject(ActivatedRoute);
  private readonly roteador = inject(Router);
  private readonly vocabularioApi = inject(ContextoApi);
  private readonly deteccaoMudancas = inject(ChangeDetectorRef);
  private readonly preferenciasJogo = carregarPreferenciasJogos();

  readonly jogos = JOGOS;
  readonly categorias = CATEGORIAS_JOGOS;
  readonly idJogo = signal<string | null>(null);
  readonly busca = signal('');
  readonly categoria = signal('Todas');
  readonly jogosFiltrados = computed(() => {
    const termo = this.busca().trim().toLocaleLowerCase('pt-BR');
    return this.jogos.filter((jogo) =>
      (this.categoria() === 'Todas' || jogo.categoria === this.categoria())
      && (!termo || `${jogo.titulo} ${jogo.categoria} ${jogo.descricao}`.toLocaleLowerCase('pt-BR').includes(termo)),
    );
  });
  readonly jogoSelecionado = computed(() => this.jogos.find((jogo) => jogo.id === this.idJogo()) ?? null);
  readonly cartas = signal<CartaMemoria[]>([]);
  readonly segundos = signal(0);
  readonly gradeNumerica = signal<number[]>([]);
  readonly valoresSequencia = signal<number[]>([]);
  readonly letrasAnagrama = signal<string[]>([]);
  readonly selecaoAnagrama = signal<number[]>([]);
  readonly palpitesContexto = signal<PalpiteContexto[]>([]);
  readonly dicasContextoReveladas = signal<string[]>([]);
  readonly alternativasSequencia = signal<number[]>([]);
  readonly historicoRespostas = signal<RespostaHistorica[]>([]);
  private readonly estatisticasCalculo = new Map<string, EstatisticaOperacao>();
  readonly datasDesafiosContexto = DATAS_DESAFIOS_CONTEXTO;
  dataContextoSelecionada = DATAS_DESAFIOS_CONTEXTO[0]!;
  palavraRecenteContexto = '';

  readonly letrasForca = signal<string[]>([]);
  readonly teclado = 'QWERTYUIOPASDFGHJKLZXCVBNM'.split('');
  readonly categoriasForca = [
    'Animais', 'Frutas', 'Alimentos', 'Objetos', 'Tecnologia', 'Ciências',
    'Geografia', 'História', 'Literatura', 'Profissões', 'Cultura', 'Natureza', 'Esportes',
  ];
  carregandoDesafio = false;
  validandoPalpite = false;

  dificuldade: Dificuldade = 'Fácil';
  modoPartida: ModoJogoCerebral = 'classico';
  categoriaForca = 'Todas';
  sonsAtivos = this.preferenciasJogo.sonsAtivos;
  animacoesAtivas = this.preferenciasJogo.animacoesAtivas;
  intensidadeVisual = this.preferenciasJogo.intensidadeVisual;
  tamanhoGradeMemoria = 4;
  resposta = '';
  retorno = '';
  iniciada = false;
  pausada = false;
  finalizada = false;
  venceu = false;
  tentativas = 0;
  acertos = 0;
  acertosLetras = 0;
  erros = 0;
  sequenciaAcertos = 0;
  maiorSequencia = 0;
  questoesConcluidas = 0;
  questoesPorPartida = 10;
  tempoRestante = 60;
  dicaSequencia = '';
  dicaSequenciaRevelada = false;
  categoriaPalavraForca = '';
  descricaoCategoriaForca = '';
  dicasForcaReveladas: string[] = [];
  conquistasDesbloqueadas: string[] = [];
  private tentativasQuestao = 0;
  private readonly palavrasUsadasForca = new Set<string>();
  pontuacao = 0;
  numeroAlvo = 1;
  tentativasTermo: string[] = [];
  palavraTermo = 'MENTE';
  palavraForca = '';
  enunciadoCalculo = '';
  respostaCalculo = 42;
  explicacaoCalculo = '';
  desafioContexto: DesafioContexto = { enunciado: '', dicas: [] };
  respostaSequencia = 15;
  regraSequencia = '';
  private temporizador?: ReturnType<typeof setInterval>;
  private atrasoMemoria?: ReturnType<typeof setTimeout>;
  private requisicaoDesafio = 0;
  private historicoContexto = carregarHistoricoContexto();

  constructor() {
    this.rota.data.subscribe((dados) => {
      const id = typeof dados['idJogo'] === 'string' ? dados['idJogo'] : null;
      if (id !== this.idJogo()) this.reiniciarRodada();
      this.idJogo.set(id);
    });
    this.rota.queryParamMap.subscribe((parametros) => {
      this.busca.set(parametros.get('q') ?? '');
      this.categoria.set(parametros.get('categoria') ?? 'Todas');
    });
  }

  ngOnDestroy(): void {
    this.requisicaoDesafio += 1;
    this.pararCronometro();
    if (this.atrasoMemoria) clearTimeout(this.atrasoMemoria);
  }

  abrirJogo(jogo: Jogo): void {
    void this.roteador.navigate(['/jogos', jogo.id]);
  }

  voltarAoCatalogo(): void {
    const jogoId = this.jogoSelecionado()?.id;
    if (['sequencia-numerica', 'calculo-mental', 'forca'].includes(jogoId ?? '')
      && this.iniciada && !this.finalizada && typeof window !== 'undefined'
      && !window.confirm('Sair agora? O progresso desta partida não será salvo.')) return;
    this.pararCronometro();
    void this.roteador.navigate(['/jogos'], { queryParamsHandling: 'preserve' });
  }

  selecionarDataContexto(data: string): void {
    if (!this.datasDesafiosContexto.includes(data) || data === this.dataContextoSelecionada) return;
    this.dataContextoSelecionada = data;
    if (this.iniciada || this.carregandoDesafio) void this.iniciarRodada();
  }

  formatarDataContexto(data: string): string {
    return new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(new Date(`${data}T00:00:00.000Z`));
  }

  atualizarBusca(valor: string): void {
    this.busca.set(valor);
    void this.roteador.navigate(['/jogos'], {
      queryParams: { q: valor || null, categoria: this.categoria() === 'Todas' ? null : this.categoria() },
      queryParamsHandling: 'merge',
    });
  }

  definirCategoria(valor: string): void {
    this.categoria.set(valor);
    void this.roteador.navigate(['/jogos'], {
      queryParams: { q: this.busca() || null, categoria: valor === 'Todas' ? null : valor },
    });
  }

  async iniciarRodada(): Promise<void> {
    const jogo = this.jogoSelecionado();
    if (!jogo) return;
    this.reiniciarRodada();
    const idRequisicao = this.requisicaoDesafio;
    if (jogo.id === 'contexto' || jogo.id === 'termo' || jogo.id === 'forca') {
      this.carregandoDesafio = true;
      try {
        if (idRequisicao !== this.requisicaoDesafio) return;
        if (jogo.id === 'contexto') {
          const desafio = await this.vocabularioApi.obterDesafioContexto(this.dificuldade, this.dataContextoSelecionada);
          if (idRequisicao !== this.requisicaoDesafio) return;
          this.dataContextoSelecionada = desafio.data;
          this.desafioContexto = { enunciado: desafio.enunciado, dicas: [desafio.dica] };
          this.dicasContextoReveladas.set([desafio.dica]);
          const palpitesSalvos = this.historicoContexto[desafio.data] ?? [];
          this.palpitesContexto.set(palpitesSalvos);
          this.tentativas = palpitesSalvos.length;
        } else if (jogo.id === 'forca') {
          const desafio = await this.vocabularioApi.obterDesafioForca(
            this.dificuldade,
            this.modoPartida === 'categorias' ? this.categoriaForca : 'Todas',
            [],
          );
          if (idRequisicao !== this.requisicaoDesafio) return;
          this.palavraForca = desafio.word;
          this.categoriaPalavraForca = desafio.category;
          this.descricaoCategoriaForca = desafio.clue;
          this.palavrasUsadasForca.add(this.normalizarLetraForca(desafio.word));
        } else {
          const palavra = await this.vocabularioApi.obterPalavraDesafio(jogo.id, this.dificuldade);
          if (idRequisicao !== this.requisicaoDesafio) return;
          if (jogo.id === 'termo') this.palavraTermo = palavra;
        }
      } catch (erro: unknown) {
        if (!(erro instanceof HttpErrorResponse)) throw erro;
        console.error('Falha ao carregar o desafio de vocabulário.', erro);
        if (idRequisicao === this.requisicaoDesafio) {
          this.retorno = 'Não foi possível carregar o vocabulário. Verifique a conexão e tente novamente.';
        }
        return;
      } finally {
        if (idRequisicao === this.requisicaoDesafio) {
          this.carregandoDesafio = false;
          this.deteccaoMudancas.markForCheck();
        }
      }
    }
    if (idRequisicao !== this.requisicaoDesafio) return;
    if (jogo.id === 'anagramas') return;
    this.iniciada = true;
    if (jogo.id === 'encontre-numero') this.prepararEncontreNumero();
    if (jogo.id === 'memoria') this.prepararMemoria();
    if (jogo.id === 'sequencia-numerica') this.prepararSequencia();
    if (jogo.id === 'calculo-mental') this.prepararCalculo();
    this.tempoRestante = this.modoPartida === 'desafio' ? 120 : 60;
    this.iniciarCronometro();
    if (jogo.id === 'contexto') {
      const palavraEncontrada = this.palpitesContexto().find((palpite) => palpite.proximidade === 100);
      if (palavraEncontrada) {
        this.finalizada = true;
        this.venceu = true;
        const multiplicador = this.dificuldade === 'Fácil' ? 1 : this.dificuldade === 'Médio' ? 1.5 : 2;
        this.pontuacao = Math.round(Math.max(20, 100 - this.tentativas * 10) * multiplicador);
        this.retorno = `Você já encontrou a palavra deste desafio: ${palavraEncontrada.palavra}.`;
        this.pararCronometro();
      }
    }
    this.deteccaoMudancas.markForCheck();
  }

  async enviarResposta(): Promise<void> {
    const jogo = this.jogoSelecionado();
    if (!jogo || !this.iniciada || this.pausada || this.finalizada || this.validandoPalpite) return;
    const entrada = this.resposta.trim();
    let palpite = entrada.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleUpperCase('pt-BR');
    let palavraValidada = entrada;
    if (jogo.id === 'contexto' || jogo.id === 'termo') {
      const idValidacao = this.requisicaoDesafio;
      this.validandoPalpite = true;
      try {
        const tentativasAnteriores = jogo.id === 'contexto'
          ? this.palpitesContexto().map((item) => item.palavra)
          : this.tentativasTermo;
        const validacao = jogo.id === 'contexto'
          ? await this.vocabularioApi.avaliarPalpiteContexto(
            entrada,
            tentativasAnteriores,
            this.dificuldade,
            this.dataContextoSelecionada,
          )
          : await this.vocabularioApi.validarPalpite(entrada, tentativasAnteriores);
        if (idValidacao !== this.requisicaoDesafio || jogo.id !== this.jogoSelecionado()?.id) return;
        if (!validacao.valid) {
          this.retorno = validacao.message ?? 'Essa palavra não é válida. Tente outra.';
          return;
        }
        palpite = (validacao.word ?? entrada)
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .toLocaleUpperCase('pt-BR');
        palavraValidada = validacao.word ?? entrada;
        if (jogo.id === 'contexto') {
          this.tentativas += 1;
          this.resposta = '';
          if (validacao.won) {
            this.adicionarPalpiteContexto(palavraValidada.toLocaleUpperCase('pt-BR'), 100);
            this.concluirRodada(true, `Isso mesmo! A palavra era ${validacao.correctWord ?? palpite}.`);
            return;
          }
          const proximidade = validacao.proximity ?? 0;
          this.adicionarPalpiteContexto(palavraValidada.toLocaleUpperCase('pt-BR'), proximidade);
          if (validacao.hint) this.dicasContextoReveladas.update((dicas) => [...dicas, validacao.hint!]);
          this.retorno = proximidade >= 70
            ? 'Boa aproximação demonstrativa! A classificação semântica real ainda não está integrada.'
            : 'Ainda não. Use as pistas para se aproximar da palavra.';
          return;
        }
      } catch (erro: unknown) {
        if (!(erro instanceof HttpErrorResponse)) throw erro;
        console.error('Falha ao validar a palavra enviada.', erro);
        if (idValidacao === this.requisicaoDesafio) {
          this.retorno = 'Não foi possível validar a palavra. Verifique a conexão e tente novamente.';
        }
        return;
      } finally {
        if (idValidacao === this.requisicaoDesafio) {
          this.validandoPalpite = false;
          this.deteccaoMudancas.markForCheck();
        }
      }
    } else if (!entrada) {
      this.retorno = 'Digite uma palavra para continuar.';
      return;
    }

    this.tentativas += 1;
    this.resposta = '';
    if (jogo.id === 'sequencia-numerica') {
      this.responderDesafioNumerico(Number(palpite), this.respostaSequencia, this.regraSequencia);
      return;
    }
    if (jogo.id === 'calculo-mental') {
      this.responderDesafioNumerico(Number(palpite), this.respostaCalculo, this.explicacaoCalculo);
      return;
    }
    if (jogo.id === 'termo') {
      this.tentativasTermo.push(palpite);
      if (palpite === this.palavraTermo) {
        this.concluirRodada(true, `Muito bem! A palavra era ${this.palavraTermo}.`);
      } else if (this.tentativas >= 6) {
        this.concluirRodada(false, `As tentativas acabaram. A palavra era ${this.palavraTermo}.`);
      } else {
        this.retorno = 'Confira as cores: posição certa, letra presente ou letra que não aparece.';
      }
    }
  }

  virarCarta(indice: number): void {
    const carta = this.cartas()[indice];
    if (!carta || this.pausada || carta.virada || carta.combinada || this.finalizada
      || this.cartas().filter((elemento) => elemento.virada && !elemento.combinada).length >= 2) return;
    this.cartas.update((todos) => todos.map((elemento, atual) => atual === indice ? { ...elemento, virada: true } : elemento));
    const viradas = this.cartas().map((elemento) => elemento).filter((elemento) => elemento.virada && !elemento.combinada);
    if (viradas.length !== 2) return;
    this.tentativas += 1;
    if (viradas[0]?.par === viradas[1]?.par) {
      this.cartas.update((todos) => todos.map((elemento) => elemento.par === viradas[0]?.par ? { ...elemento, combinada: true } : elemento));
      if (this.cartas().every((elemento) => elemento.combinada)) this.concluirRodada(true, 'Todos os pares encontrados. Memória afiada!');
    } else {
      if (this.atrasoMemoria) clearTimeout(this.atrasoMemoria);
      this.atrasoMemoria = setTimeout(() => this.cartas.update((todos) => todos.map((elemento) => elemento.combinada ? elemento : { ...elemento, virada: false })), 800);
    }
  }

  adicionarLetra(letra: string): void {
    if (!this.finalizada && !this.pausada && this.resposta.length < this.palavraTermo.length) this.resposta += letra;
  }

  removerLetra(): void {
    this.resposta = this.resposta.slice(0, -1);
  }

  classeLetraTermo(letra: string, indice: number, palpite: string): string {
    if (palpite[indice] === this.palavraTermo[indice]) return 'correta';
    const quantidadeAlvo = [...this.palavraTermo].filter((letraAlvo) => letraAlvo === letra).length;
    const quantidadeExata = [...palpite].filter((letraPalpite, indicePalpite) => letraPalpite === letra && this.palavraTermo[indicePalpite] === letra).length;
    const quantidadeAnteriorNaoExata = [...palpite.slice(0, indice)].filter((letraPalpite, indicePalpite) =>
      letraPalpite === letra && this.palavraTermo[indicePalpite] !== letra,
    ).length;
    return quantidadeAnteriorNaoExata < quantidadeAlvo - quantidadeExata ? 'presente' : 'ausente';
  }

  classeTeclaTermo(letra: string): string {
    const estados = this.tentativasTermo
      .filter((palpite) => palpite.includes(letra))
      .flatMap((palpite) => [...palpite]
        .map((letraPalpite, indice) => letraPalpite === letra ? this.classeLetraTermo(letra, indice, palpite) : ''));
    if (estados.includes('correta')) return 'correta';
    if (estados.includes('presente')) return 'presente';
    return estados.includes('ausente') ? 'ausente' : '';
  }

  respostaAtualAnagrama(): string {
    return this.selecaoAnagrama().map((indice) => this.letrasAnagrama()[indice] ?? '').join('');
  }

  paresEncontrados(): number {
    return this.cartas().filter((carta) => carta.combinada).length / 2;
  }

  selecionarLetraAnagrama(indice: number): void {
    if (this.pausada || this.finalizada || this.selecaoAnagrama().includes(indice)) return;
    this.selecaoAnagrama.update((selecionadas) => [...selecionadas, indice]);
    this.resposta = this.respostaAtualAnagrama();
  }

  desfazerLetraAnagrama(): void {
    if (this.pausada || this.finalizada) return;
    this.selecaoAnagrama.update((selecionadas) => selecionadas.slice(0, -1));
    this.resposta = this.respostaAtualAnagrama();
  }

  escolherLetraForca(letra: string): void {
    const letraNormalizada = this.normalizarLetraForca(letra);
    if (this.pausada || this.finalizada || this.carregandoDesafio || this.letraUsadaForca(letraNormalizada)) return;
    this.letrasForca.update((palpites) => [...palpites, letraNormalizada]);
    this.tentativas += 1;
    const acerto = this.palavraForcaNormalizada().includes(letraNormalizada);
    this.reproduzirFeedback(acerto);
    if (acerto) this.acertosLetras += 1;
    else this.erros += 1;
    if (this.palavraForcaNormalizada().every((elemento) => this.letraAcertadaForca(elemento))) {
      this.resolverPalavraForca();
    } else if (this.errosForca() >= this.limiteErrosForca()) {
      this.concluirRodada(false, `Fim de jogo. A palavra era ${this.palavraForca}.`);
    } else if (this.palavraForcaNormalizada().includes(letraNormalizada)) {
      this.retorno = 'Boa! Essa letra faz parte da palavra.';
    } else {
      this.retorno = 'Essa letra não aparece. Tente outra!';
    }
  }

  errosForca(): number {
    const letrasDaPalavra = new Set(this.palavraForcaNormalizada());
    return this.letrasForca().filter((letra) => !letrasDaPalavra.has(letra)).length;
  }

  classeTeclaForca(letra: string): string {
    const letraNormalizada = this.normalizarLetraForca(letra);
    if (this.dicasForcaReveladas.includes(letraNormalizada)) return 'dica';
    if (!this.letrasForca().includes(letraNormalizada)) return '';
    return this.palavraForcaNormalizada().includes(letraNormalizada) ? 'correta' : 'ausente';
  }

  letraUsadaForca(letra: string): boolean {
    const normalizada = this.normalizarLetraForca(letra);
    return this.letrasForca().includes(normalizada) || this.dicasForcaReveladas.includes(normalizada);
  }

  private letraAcertadaForca(letra: string): boolean {
    return this.letrasForca().includes(letra) || this.dicasForcaReveladas.includes(letra);
  }

  letraReveladaForca(letra: string): boolean {
    const normalizada = this.normalizarLetraForca(letra);
    return this.finalizada || this.letrasForca().includes(normalizada) || this.dicasForcaReveladas.includes(normalizada);
  }

  private resolverPalavraForca(): void {
    this.acertos += 1;
    this.sequenciaAcertos += 1;
    this.maiorSequencia = Math.max(this.maiorSequencia, this.sequenciaAcertos);
    const multiplicador = this.multiplicadorDificuldade();
    const pontosPalavra = Math.max(20, 100 - this.errosForca() * 10 - this.dicasForcaReveladas.length * 15);
    this.pontuacao += Math.round(pontosPalavra * multiplicador);
    this.retorno = `Você salvou a rodada! A palavra era ${this.palavraForca}. ${this.descricaoCategoriaForca}`;

    if (this.modoPartida === 'classico' || this.modoPartida === 'categorias') {
      this.concluirRodada(true, this.retorno);
    } else if (this.modoPartida === 'desafio' && this.acertos >= 5) {
      this.concluirRodada(true, 'Desafio completo: cinco palavras descobertas!');
    } else {
      void this.carregarProximaPalavraForca();
    }
  }

  private async carregarProximaPalavraForca(): Promise<void> {
    const idRequisicao = ++this.requisicaoDesafio;
    this.carregandoDesafio = true;
    try {
      const desafio = await this.vocabularioApi.obterDesafioForca(
        this.dificuldadeForcaAtual(),
        this.modoPartida === 'categorias' ? this.categoriaForca : 'Todas',
        [...this.palavrasUsadasForca],
      );
      if (idRequisicao !== this.requisicaoDesafio || this.jogoSelecionado()?.id !== 'forca') return;
      this.palavraForca = desafio.word;
      this.categoriaPalavraForca = desafio.category;
      this.descricaoCategoriaForca = desafio.clue;
      this.palavrasUsadasForca.add(this.normalizarLetraForca(desafio.word));
      this.letrasForca.set([]);
      this.dicasForcaReveladas = [];
    } catch (erro: unknown) {
      if (!(erro instanceof HttpErrorResponse)) throw erro;
      console.error('Falha ao carregar a próxima palavra da Forca.', erro);
      if (idRequisicao === this.requisicaoDesafio) {
        this.concluirRodada(this.acertos > 0, 'Não foi possível carregar outra palavra. A partida foi encerrada.');
      }
    } finally {
      if (idRequisicao === this.requisicaoDesafio) {
        this.carregandoDesafio = false;
        this.deteccaoMudancas.markForCheck();
      }
    }
  }

  private dificuldadeForcaAtual(): Dificuldade {
    if (this.modoPartida !== 'sequencia') return this.dificuldade;
    const niveis: Dificuldade[] = ['Fácil', 'Médio', 'Difícil'];
    const nivelInicial = niveis.indexOf(this.dificuldade);
    return niveis[Math.min(2, nivelInicial + Math.floor(this.acertos / 3))] ?? this.dificuldade;
  }

  private palavraForcaNormalizada(): string[] {
    return [...this.palavraForca].map((letra) => this.normalizarLetraForca(letra));
  }

  private normalizarLetraForca(letra: string): string {
    return letra.normalize('NFD').replace(/\p{M}/gu, '').toLocaleUpperCase('pt-BR');
  }

  limiteErrosForca(): number {
    return this.dificuldadeForcaAtual() === 'Difícil' ? 8 : 7;
  }

  posicoesTermo(): number[] {
    return Array.from({ length: this.palavraTermo.length }, (_, indice) => indice);
  }

  alternarPausa(): void {
    if (!this.iniciada || this.finalizada) return;
    this.pausada = !this.pausada;
    if (this.pausada) this.pararCronometro();
    else this.iniciarCronometro();
  }

  tempoFormatado(): string {
    return `${String(Math.floor(this.segundos() / 60)).padStart(2, '0')}:${String(this.segundos() % 60).padStart(2, '0')}`;
  }

  enunciadoDe(jogo: Jogo): string {
    if (jogo.id === 'contexto') return this.desafioContexto.enunciado;
    if (jogo.id === 'anagramas') return 'Toque nas letras para reorganizá-las e descobrir a palavra.';
    if (jogo.id === 'sequencia-numerica') return `Complete a sequência. ${this.regraSequencia}`;
    if (jogo.id === 'calculo-mental') return this.enunciadoCalculo;
    return jogo.descricao;
  }

  voltarParaInicio(): void {
    this.reiniciarRodada();
  }

  protected concluirRodada(sucesso: boolean, mensagem: string): void {
    if (this.finalizada) return;
    this.finalizada = true;
    this.pausada = false;
    this.venceu = sucesso;
    this.retorno = mensagem;
    const idJogo = this.jogoSelecionado()?.id;
    if (idJogo === 'encontre-numero') {
      const erros = this.tentativas - this.gradeNumerica().length;
      this.pontuacao = sucesso ? Math.round(Math.max(20, 100 - erros * 8) * (this.dificuldade === 'Difícil' ? 2 : this.dificuldade === 'Médio' ? 1.5 : 1)) : 0;
    } else if (idJogo !== 'sequencia-numerica' && idJogo !== 'calculo-mental' && idJogo !== 'forca') {
      this.pontuacao = sucesso ? Math.round(Math.max(20, 100 - this.tentativas * 10) * (this.dificuldade === 'Difícil' ? 2 : this.dificuldade === 'Médio' ? 1.5 : 1)) : 0;
    }
    this.registrarConquistas();
    this.pararCronometro();
    this.salvarResultado();
  }

  protected reiniciarRodada(): void {
    this.requisicaoDesafio += 1;
    this.pararCronometro();
    if (this.atrasoMemoria) clearTimeout(this.atrasoMemoria);
    this.iniciada = false;
    this.pausada = false;
    this.finalizada = false;
    this.venceu = false;
    this.tentativas = 0;
    this.acertos = 0;
    this.acertosLetras = 0;
    this.erros = 0;
    this.sequenciaAcertos = 0;
    this.maiorSequencia = 0;
    this.questoesConcluidas = 0;
    this.tentativasQuestao = 0;
    this.estatisticasCalculo.clear();
    this.tempoRestante = this.modoPartida === 'desafio' ? 120 : 60;
    this.pontuacao = 0;
    this.segundos.set(0);
    this.resposta = '';
    this.retorno = '';
    this.carregandoDesafio = false;
    this.validandoPalpite = false;
    this.tentativasTermo = [];
    this.cartas.set([]);
    this.gradeNumerica.set([]);
    this.valoresSequencia.set([]);
    this.alternativasSequencia.set([]);
    this.historicoRespostas.set([]);
    this.letrasAnagrama.set([]);
    this.selecaoAnagrama.set([]);
    this.palpitesContexto.set([]);
    this.palavraRecenteContexto = '';
    this.dicasContextoReveladas.set([]);
    this.letrasForca.set([]);
    this.dicasForcaReveladas = [];
    this.categoriaPalavraForca = '';
    this.descricaoCategoriaForca = '';
    this.dicaSequencia = '';
    this.dicaSequenciaRevelada = false;
    this.conquistasDesbloqueadas = [];
    this.palavrasUsadasForca.clear();
    this.palavraTermo = 'MENTE';
    this.palavraForca = '';
    this.numeroAlvo = 1;
  }

  private prepararEncontreNumero(): void {
    this.numeroAlvo = 1;
    this.gradeNumerica.set(Array.from({ length: 100 }, (_, indice) => indice + 1));
  }

  private prepararMemoria(): void {
    const pares = this.tamanhoGradeMemoria ** 2 / 2;
    const figuras = Array.from({ length: pares }, (_, indice) =>
      String.fromCodePoint(0x1f300 + indice),
    );
    const selecionadas = figuras.slice(0, pares);
    this.cartas.set(this.embaralhar([...selecionadas, ...selecionadas]
      .map((icone, indice) => ({ icone, par: indice % pares, virada: false, combinada: false }))));
  }

  opcoesModoJogo(): { valor: ModoJogoCerebral; rotulo: string }[] {
    if (this.idJogo() === 'forca') {
      return [
        { valor: 'classico', rotulo: 'Clássico · uma palavra' },
        { valor: 'sequencia', rotulo: 'Sequência · até encerrar' },
        { valor: 'desafio', rotulo: 'Desafio · cinco palavras, 2 min' },
        { valor: 'categorias', rotulo: 'Categoria · escolha um tema' },
      ];
    }
    return [
      { valor: 'classico', rotulo: 'Clássico · 10 questões' },
      { valor: 'tempo', rotulo: 'Contra o tempo · 60 segundos' },
      { valor: 'infinito', rotulo: 'Infinito · encerre quando quiser' },
      { valor: 'precisao', rotulo: 'Precisão · até 3 erros' },
    ];
  }

  progressoPartida(): number {
    if (this.idJogo() === 'forca') {
      return this.modoPartida === 'desafio'
        ? Math.min(100, this.acertos * 20)
        : this.modoPartida === 'classico' || this.modoPartida === 'categorias'
          ? (this.finalizada ? 100 : 0)
          : Math.min(100, this.acertos * 10);
    }
    if (this.modoPartida === 'infinito' || this.modoPartida === 'tempo') return 0;
    return Math.min(100, this.questoesConcluidas * 10);
  }

  dificuldadeAtualPartida(): Dificuldade {
    if (this.idJogo() === 'forca') return this.dificuldadeForcaAtual();
    const niveis: Dificuldade[] = ['Fácil', 'Médio', 'Difícil'];
    return niveis[this.nivelDesafioNumerico()] ?? this.dificuldade;
  }

  recordePessoal(): number {
    const jogo = this.jogoSelecionado();
    if (!jogo) return 0;
    return carregarProgresso().recordes[`${jogo.id}:${this.dificuldade}`]?.melhorPontuacao ?? 0;
  }

  recordeTempoFormatado(): string {
    const jogo = this.jogoSelecionado();
    const tempo = jogo
      ? carregarProgresso().recordes[`${jogo.id}:${this.dificuldade}`]?.melhorTempo ?? 0
      : 0;
    return tempo ? `${tempo}s` : '—';
  }

  partidasConcluidasPessoais(): number {
    const jogo = this.jogoSelecionado();
    return jogo
      ? carregarProgresso().recordes[`${jogo.id}:${this.dificuldade}`]?.partidasConcluidas ?? 0
      : 0;
  }

  maiorSequenciaPessoal(): number {
    const jogo = this.jogoSelecionado();
    return jogo
      ? carregarProgresso().recordes[`${jogo.id}:${this.dificuldade}`]?.maiorSequencia ?? 0
      : 0;
  }

  precisaoPartida(): number {
    if (this.tentativas === 0) return 100;
    const acertos = this.idJogo() === 'forca' ? this.acertosLetras : this.acertos;
    return Math.round((acertos / this.tentativas) * 100);
  }

  tempoRestanteFormatado(): string {
    return `${String(Math.floor(this.tempoRestante / 60)).padStart(2, '0')}:${String(this.tempoRestante % 60).padStart(2, '0')}`;
  }

  tempoMedioQuestao(): number {
    const questoes = this.idJogo() === 'forca' ? this.acertos : this.questoesConcluidas;
    return questoes ? Math.round(this.segundos() / questoes) : 0;
  }

  operacoesCalculadas(): EstatisticaOperacao[] {
    return [...this.estatisticasCalculo.values()];
  }

  salvarConfiguracoesJogo(): void {
    salvarPreferenciasJogos({
      sonsAtivos: this.sonsAtivos,
      animacoesAtivas: this.animacoesAtivas,
      intensidadeVisual: this.intensidadeVisual,
    });
  }

  definirSonsAtivos(ativado: boolean): void {
    this.sonsAtivos = ativado;
    this.salvarConfiguracoesJogo();
  }

  definirAnimacoesAtivas(ativadas: boolean): void {
    this.animacoesAtivas = ativadas;
    this.salvarConfiguracoesJogo();
  }

  definirIntensidadeVisual(intensidade: 'normal' | 'suave'): void {
    this.intensidadeVisual = intensidade;
    this.salvarConfiguracoesJogo();
  }

  revelarDicaSequencia(): void {
    if (!this.dicaSequenciaRevelada && !this.finalizada) {
      this.dicaSequenciaRevelada = true;
      this.pontuacao = Math.max(0, this.pontuacao - 10);
    }
  }

  responderAlternativaSequencia(valor: number): void {
    if (this.pausada || this.finalizada) return;
    this.resposta = String(valor);
    void this.enviarResposta();
  }

  finalizarPartidaInfinita(): void {
    if (this.modoPartida === 'infinito' || this.modoPartida === 'sequencia') {
      this.concluirRodada(this.acertos > 0, 'Partida encerrada. Confira seu resultado.');
    }
  }

  capturarTeclaJogo(evento: KeyboardEvent): void {
    if (this.idJogo() !== 'forca' || !this.iniciada || this.pausada || this.finalizada || this.carregandoDesafio) return;
    const alvo = evento.target;
    if (alvo instanceof HTMLElement && (alvo.isContentEditable || /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(alvo.tagName))) return;
    if (/^[a-z]$/i.test(evento.key)) {
      evento.preventDefault();
      this.escolherLetraForca(evento.key);
    }
  }

  revelarDicaForca(): void {
    if (!this.iniciada || this.pausada || this.finalizada || this.dicasForcaReveladas.length >= 2) return;
    const letraDisponivel = [...new Set(this.palavraForcaNormalizada())]
      .find((letra) => !this.letraAcertadaForca(letra));
    if (!letraDisponivel) return;
    this.dicasForcaReveladas = [...this.dicasForcaReveladas, letraDisponivel];
    this.retorno = 'Dica usada: uma letra foi revelada. Serão descontados 15 pontos ao concluir a palavra.';
  }

  private reproduzirFeedback(acertou: boolean): void {
    if (!this.sonsAtivos) return;
    if (typeof AudioContext === 'undefined') {
      this.sonsAtivos = false;
      this.salvarConfiguracoesJogo();
      this.retorno = 'Áudio indisponível neste navegador; o som foi desativado.';
      return;
    }
    try {
      const contexto = new AudioContext();
      const oscilador = contexto.createOscillator();
      const volume = contexto.createGain();
      oscilador.frequency.value = acertou ? 660 : 220;
      volume.gain.value = 0.035;
      oscilador.connect(volume);
      volume.connect(contexto.destination);
      oscilador.onended = () => {
        void contexto.close().catch((erro: unknown) => console.warn('Não foi possível encerrar o áudio do jogo.', erro));
      };
      oscilador.start();
      oscilador.stop(contexto.currentTime + 0.12);
    } catch (erro: unknown) {
      console.warn('Não foi possível reproduzir o feedback sonoro.', erro);
      this.sonsAtivos = false;
      this.salvarConfiguracoesJogo();
    }
  }

  private adicionarPalpiteContexto(palavra: string, proximidade: number): void {
    this.palavraRecenteContexto = palavra;
    const palpites = [...this.palpitesContexto(), { palavra, proximidade }]
      .sort((primeiro, segundo) => segundo.proximidade - primeiro.proximidade);
    this.palpitesContexto.set(palpites);
    this.historicoContexto = { ...this.historicoContexto, [this.dataContextoSelecionada]: palpites };
    salvarHistoricoContexto(this.dataContextoSelecionada, palpites);
  }

  corPalpite(proximidade: number): string {
    if (proximidade >= 85) return '#169b7b';
    if (proximidade >= 65) return '#e69a26';
    if (proximidade >= 40) return '#7867bf';
    return '#6551a6';
  }

  private prepararSequencia(): void {
    const nivel = this.nivelDesafioNumerico();
    const desafios: DesafioSequencia[] = nivel === 0
      ? [
        (() => {
          const inicio = this.sortearEntre(1, 8);
          const passo = this.sortearEntre(2, 5);
          return {
            valores: Array.from({ length: 4 }, (_, indice) => inicio + passo * indice),
            resposta: inicio + passo * 4,
            regra: `A sequência soma ${passo} a cada passo.`,
            dica: 'Compare quanto cada número aumenta.',
          };
        })(),
        (() => {
          const inicio = this.sortearEntre(1, 4);
          return {
            valores: Array.from({ length: 4 }, (_, indice) => 2 * (inicio + indice)),
            resposta: 2 * (inicio + 4),
            regra: 'São números pares consecutivos.',
            dica: 'Observe se todos os termos têm a mesma paridade.',
          };
        })(),
        {
          valores: [1, 1, 2, 3, 5],
          resposta: 8,
          regra: 'Cada termo soma os dois anteriores (Fibonacci).',
          dica: 'Tente combinar os dois termos anteriores.',
        },
      ]
      : nivel === 1
        ? [
          (() => {
            const inicio = this.sortearEntre(1, 4);
            const fator = this.sortearEntre(2, 3);
            return {
              valores: Array.from({ length: 4 }, (_, indice) => inicio * fator ** indice),
              resposta: inicio * fator ** 4,
              regra: `Cada termo é multiplicado por ${fator}.`,
              dica: 'Procure uma razão constante entre os termos.',
            };
          })(),
          (() => {
            const inicio = this.sortearEntre(1, 5);
            const soma = this.sortearEntre(3, 6);
            const subtracao = this.sortearEntre(1, 2);
            const valores = [inicio];
            for (let indice = 1; indice < 5; indice += 1) {
              valores.push(valores[indice - 1]! + (indice % 2 ? soma : -subtracao));
            }
            return {
              valores,
              resposta: valores[4]! + soma,
              regra: `As operações alternam +${soma} e −${subtracao}.`,
              dica: 'Separe os aumentos e as reduções.',
            };
          })(),
          {
            valores: [2, 3, 5, 7, 11],
            resposta: 13,
            regra: 'A sequência contém números primos em ordem.',
            dica: 'Os termos só podem ser divididos por 1 e por eles mesmos.',
          },
        ]
        : [
          (() => {
            const inicio = this.sortearEntre(1, 3);
            return {
              valores: Array.from({ length: 5 }, (_, indice) => (inicio + indice) * (inicio + indice + 1)),
              resposta: (inicio + 5) * (inicio + 6),
              regra: 'Cada termo é n × (n + 1); as diferenças aumentam de 2 em 2.',
              dica: 'Compare as diferenças entre termos consecutivos.',
            };
          })(),
          (() => {
            const par = this.sortearEntre(1, 3) * 2;
            const impar = this.sortearEntre(4, 7) * 2 + 1;
            return {
              valores: Array.from({ length: 6 }, (_, indice) => indice % 2 ? impar + Math.floor(indice / 2) * 3 : par + indice),
              resposta: par + 6,
              regra: 'Há duas sequências intercaladas: pares aumentam de 2 e ímpares de 3.',
              dica: 'Observe separadamente as posições pares e ímpares.',
            };
          })(),
          {
            valores: [1, 8, 27, 64, 125],
            resposta: 216,
            regra: 'Os termos são cubos perfeitos consecutivos.',
            dica: 'Pense em números elevados à terceira potência.',
          },
        ];
    const desafio = desafios[this.sortearEntre(0, desafios.length - 1)]!;
    this.valoresSequencia.set(desafio.valores);
    this.respostaSequencia = desafio.resposta;
    this.regraSequencia = desafio.regra;
    this.dicaSequencia = desafio.dica;
    this.dicaSequenciaRevelada = false;
    this.alternativasSequencia.set(this.embaralhar([
      desafio.resposta,
      desafio.resposta + this.sortearEntre(1, 8),
      desafio.resposta - this.sortearEntre(1, 7),
      desafio.resposta + this.sortearEntre(9, 16),
    ].filter((valor, indice, todos) => todos.indexOf(valor) === indice)));
    while (this.alternativasSequencia().length < 4) {
      const distrator = desafio.resposta + this.alternativasSequencia().length + 17;
      this.alternativasSequencia.update((valores) => [...valores, distrator]);
    }
  }

  private prepararCalculo(): void {
    const nivel = this.nivelDesafioNumerico();
    const tipo = this.sortearEntre(0, nivel === 0 ? 3 : nivel === 1 ? 5 : 6);
    if (nivel === 0) {
      const primeiro = this.sortearEntre(4, 20);
      const segundo = this.sortearEntre(2, 12);
      if (tipo === 0) {
        this.enunciadoCalculo = `${primeiro} + ${segundo}`;
        this.respostaCalculo = primeiro + segundo;
        this.explicacaoCalculo = `${primeiro} + ${segundo} = ${this.respostaCalculo}.`;
      } else if (tipo === 1) {
        const maior = Math.max(primeiro, segundo);
        const menor = Math.min(primeiro, segundo);
        this.enunciadoCalculo = `${maior} − ${menor}`;
        this.respostaCalculo = maior - menor;
        this.explicacaoCalculo = `${maior} − ${menor} = ${this.respostaCalculo}.`;
      } else if (tipo === 2) {
        this.enunciadoCalculo = `${primeiro} × ${segundo}`;
        this.respostaCalculo = primeiro * segundo;
        this.explicacaoCalculo = `${primeiro} grupos de ${segundo} resultam em ${this.respostaCalculo}.`;
      } else {
        const divisor = this.sortearEntre(2, 10);
        const quociente = this.sortearEntre(2, 12);
        this.enunciadoCalculo = `${divisor * quociente} ÷ ${divisor}`;
        this.respostaCalculo = quociente;
        this.explicacaoCalculo = `${divisor * quociente} dividido por ${divisor} é ${quociente}.`;
      }
    } else if (nivel === 1) {
      const primeiro = this.sortearEntre(3, 15);
      const segundo = this.sortearEntre(2, 12);
      if (tipo < 2) {
        this.enunciadoCalculo = `${primeiro} × ${segundo}`;
        this.respostaCalculo = primeiro * segundo;
        this.explicacaoCalculo = `${primeiro} × ${segundo} = ${this.respostaCalculo}.`;
      } else if (tipo === 2) {
        const divisor = this.sortearEntre(2, 12);
        const quociente = this.sortearEntre(3, 15);
        this.enunciadoCalculo = `${divisor * quociente} ÷ ${divisor}`;
        this.respostaCalculo = quociente;
        this.explicacaoCalculo = `${divisor * quociente} ÷ ${divisor} = ${quociente}.`;
      } else if (tipo === 3) {
        const base = this.sortearEntre(4, 12) * 4;
        this.enunciadoCalculo = `25% de ${base}`;
        this.respostaCalculo = base / 4;
        this.explicacaoCalculo = `25% é um quarto: ${base} ÷ 4 = ${this.respostaCalculo}.`;
      } else if (tipo === 4) {
        const raiz = this.sortearEntre(3, 12);
        this.enunciadoCalculo = `√${raiz * raiz}`;
        this.respostaCalculo = raiz;
        this.explicacaoCalculo = `${raiz} × ${raiz} = ${raiz * raiz}, então a raiz é ${raiz}.`;
      } else {
        const denominador = 4;
        const numerador = this.sortearEntre(1, 3);
        const fator = this.sortearEntre(4, 20);
        const base = denominador * fator;
        this.enunciadoCalculo = `${numerador}/${denominador} de ${base}`;
        this.respostaCalculo = numerador * fator;
        this.explicacaoCalculo = `${base} ÷ ${denominador} = ${fator}; ${fator} × ${numerador} = ${this.respostaCalculo}.`;
      }
    } else if (tipo === 5) {
      const denominador = this.sortearEntre(3, 6);
      const numerador = this.sortearEntre(1, denominador - 1);
      const fator = this.sortearEntre(5, 15);
      const base = denominador * fator;
      this.enunciadoCalculo = `${numerador}/${denominador} de ${base} + ${fator}`;
      this.respostaCalculo = numerador * fator + fator;
      this.explicacaoCalculo = `${numerador}/${denominador} de ${base} é ${numerador * fator}; somando ${fator}, resulta ${this.respostaCalculo}.`;
    } else {
      if (tipo === 0) {
        const a = this.sortearEntre(4, 12);
        const b = this.sortearEntre(4, 12);
        const c = this.sortearEntre(3, 20);
        this.enunciadoCalculo = `(${a} × ${b}) + ${c}`;
        this.respostaCalculo = a * b + c;
        this.explicacaoCalculo = `Resolva primeiro o parêntese: ${a} × ${b} = ${a * b}; depois some ${c}.`;
      } else if (tipo === 1) {
        const divisor = this.sortearEntre(3, 12);
        const quociente = this.sortearEntre(4, 15);
        const adicional = this.sortearEntre(5, 30);
        this.enunciadoCalculo = `${divisor * quociente} ÷ ${divisor} + ${adicional}`;
        this.respostaCalculo = quociente + adicional;
        this.explicacaoCalculo = `Faça a divisão primeiro: ${quociente} + ${adicional} = ${this.respostaCalculo}.`;
      } else if (tipo === 2) {
        const base = this.sortearEntre(4, 16) * 4;
        const adicional = this.sortearEntre(3, 20);
        this.enunciadoCalculo = `25% de ${base} + ${adicional}`;
        this.respostaCalculo = base / 4 + adicional;
        this.explicacaoCalculo = `Um quarto de ${base} é ${base / 4}; somando ${adicional}, resulta ${this.respostaCalculo}.`;
      } else if (tipo === 3) {
        const raiz = this.sortearEntre(4, 15);
        const adicional = this.sortearEntre(5, 25);
        this.enunciadoCalculo = `√${raiz * raiz} × 2 + ${adicional}`;
        this.respostaCalculo = raiz * 2 + adicional;
        this.explicacaoCalculo = `A raiz é ${raiz}; ${raiz} × 2 + ${adicional} = ${this.respostaCalculo}.`;
      } else if (tipo === 4) {
        const base = this.sortearEntre(3, 9);
        const adicional = this.sortearEntre(4, 30);
        this.enunciadoCalculo = `${base}² − ${adicional}`;
        this.respostaCalculo = base * base - adicional;
        this.explicacaoCalculo = `${base}² = ${base * base}; subtraindo ${adicional}, resulta ${this.respostaCalculo}.`;
      } else {
        const divisor = this.sortearEntre(2, 8);
        const primeiro = divisor * this.sortearEntre(2, 6);
        const segundo = this.sortearEntre(4, 12);
        const total = primeiro * segundo + divisor;
        this.enunciadoCalculo = `(${primeiro} × ${segundo} + ${divisor}) ÷ ${divisor}`;
        this.respostaCalculo = total / divisor;
        this.explicacaoCalculo = `Resolva o parêntese e divida ${total} por ${divisor}: ${this.respostaCalculo}.`;
      }
    }
  }

  private nivelDesafioNumerico(): number {
    const niveis: Dificuldade[] = ['Fácil', 'Médio', 'Difícil'];
    const nivelInicial = niveis.indexOf(this.dificuldade);
    const progressao = this.modoPartida === 'infinito' || this.modoPartida === 'tempo'
      ? Math.floor(this.acertos / 3)
      : 0;
    return Math.min(2, nivelInicial + progressao);
  }

  private multiplicadorDificuldade(): number {
    return [1, 1.5, 2][this.nivelDesafioNumerico()] ?? 1;
  }

  private responderDesafioNumerico(resposta: number, esperada: number, explicacao: string): void {
    const respostaCorreta = Number.isFinite(resposta) && resposta === esperada;
    if (this.idJogo() === 'calculo-mental') this.registrarOperacaoCalculada(respostaCorreta);
    const enunciado = this.idJogo() === 'sequencia-numerica'
      ? this.valoresSequencia().join(', ') + ', ?'
      : this.enunciadoCalculo;
    if (respostaCorreta) {
      this.reproduzirFeedback(true);
      this.acertos += 1;
      this.sequenciaAcertos += 1;
      this.maiorSequencia = Math.max(this.maiorSequencia, this.sequenciaAcertos);
      this.questoesConcluidas += 1;
      this.tentativasQuestao = 0;
      this.historicoRespostas.update((itens) => [
        { enunciado, resposta: String(esperada), correta: true },
        ...itens,
      ].slice(0, 5));
      this.pontuacao += Math.round((100 + Math.min(50, (this.sequenciaAcertos - 1) * 10)) * this.multiplicadorDificuldade());
      this.retorno = `Correto! ${explicacao}`;

      if ((this.modoPartida === 'classico' || this.modoPartida === 'precisao')
        && this.questoesConcluidas >= this.questoesPorPartida) {
        this.concluirRodada(true, 'Partida concluída! ' + explicacao);
        return;
      }
      this.prepararProximaQuestao();
      return;
    }

    this.erros += 1;
    this.reproduzirFeedback(false);
    this.sequenciaAcertos = 0;
    this.tentativasQuestao += 1;
    this.pontuacao = Math.max(0, this.pontuacao - 5);
    this.historicoRespostas.update((itens) => [
      { enunciado, resposta: String(Number.isFinite(resposta) ? resposta : 'inválida'), correta: false },
      ...itens,
    ].slice(0, 5));
    if (this.modoPartida === 'precisao' && this.erros >= 3) {
      this.concluirRodada(false, `A partida de precisão terminou após três erros. Resposta: ${esperada}. ${explicacao}`);
    } else if (this.tentativasQuestao >= 2) {
      this.questoesConcluidas += 1;
      this.tentativasQuestao = 0;
      this.retorno = `Resposta: ${esperada}. ${explicacao}`;
      if ((this.modoPartida === 'classico' || this.modoPartida === 'precisao')
        && this.questoesConcluidas >= this.questoesPorPartida) {
        this.concluirRodada(this.acertos > 0, `Rodada finalizada. ${this.acertos} acertos em ${this.questoesPorPartida} questões.`);
      } else {
        this.prepararProximaQuestao();
      }
    } else {
      this.retorno = 'Ainda não. Você tem mais uma tentativa nesta questão.';
    }
  }

  private prepararProximaQuestao(): void {
    const jogo = this.jogoSelecionado()?.id;
    if (jogo === 'sequencia-numerica') this.prepararSequencia();
    if (jogo === 'calculo-mental') this.prepararCalculo();
  }

  private registrarOperacaoCalculada(correta: boolean): void {
    const expressao = this.enunciadoCalculo;
    const operadores = ['+', '−', '×', '÷'].filter((operador) => expressao.includes(operador)).length;
    const tipo = expressao.includes('/')
      ? 'Frações'
      : expressao.includes('%')
        ? 'Porcentagem'
        : expressao.includes('√')
          ? 'Radiciação'
          : expressao.includes('²') || expressao.includes('³')
            ? 'Potenciação'
            : expressao.includes('(') || operadores > 1
              ? 'Expressões combinadas'
              : expressao.includes('÷')
                ? 'Divisão'
                : expressao.includes('×')
                  ? 'Multiplicação'
                  : expressao.includes('−')
                    ? 'Subtração'
                    : 'Adição';
    const atual = this.estatisticasCalculo.get(tipo) ?? { tipo, tentativas: 0, acertos: 0 };
    this.estatisticasCalculo.set(tipo, {
      ...atual,
      tentativas: atual.tentativas + 1,
      acertos: atual.acertos + (correta ? 1 : 0),
    });
  }

  private sortearEntre(minimo: number, maximo: number): number {
    return Math.floor(Math.random() * (maximo - minimo + 1)) + minimo;
  }

  protected embaralhar<T>(valores: T[]): T[] {
    const resultado = [...valores];
    for (let indice = resultado.length - 1; indice > 0; indice -= 1) {
      const troca = Math.floor(Math.random() * (indice + 1));
      [resultado[indice], resultado[troca]] = [resultado[troca]!, resultado[indice]!];
    }
    return resultado;
  }

  protected iniciarCronometro(): void {
    this.pararCronometro();
    this.temporizador = setInterval(() => {
      this.segundos.update((valor) => valor + 1);
      const cronometroAtivo = this.modoPartida === 'tempo'
        || (this.idJogo() === 'forca' && this.modoPartida === 'desafio');
      if (!cronometroAtivo) return;
      this.tempoRestante -= 1;
      if (this.tempoRestante <= 0) {
        this.concluirRodada(this.acertos > 0, 'O tempo acabou. Confira seu resultado.');
      }
    }, 1000);
  }

  protected pararCronometro(): void {
    if (this.temporizador) clearInterval(this.temporizador);
    this.temporizador = undefined;
  }

  private salvarResultado(): void {
    const jogo = this.jogoSelecionado();
    const estatisticasAvancadas = ['sequencia-numerica', 'calculo-mental', 'forca'].includes(jogo?.id ?? '');
    registrarResultado({
      titulo: jogo?.titulo ?? 'Jogo',
      pontuacao: this.pontuacao,
      precisao: estatisticasAvancadas
        ? this.precisaoPartida()
        : this.venceu ? Math.max(50, 100 - this.tentativas * 8) : Math.max(0, 50 - this.tentativas * 10),
      data: new Date().toLocaleDateString('pt-BR'),
      duracao: `${this.segundos()}s`,
      ...(estatisticasAvancadas ? {
        jogoId: jogo?.id,
        dificuldade: this.dificuldade,
        acertos: this.acertos,
        erros: this.erros,
        maiorSequencia: this.maiorSequencia,
        tempoSegundos: this.segundos(),
        conquistas: [...this.conquistasDesbloqueadas],
        venceu: this.venceu,
      } : {}),
      ...(jogo?.id === 'calculo-mental' ? {
        tempoMedioQuestao: this.tempoMedioQuestao(),
        operacoes: this.operacoesCalculadas(),
      } : {}),
    });
  }

  private registrarConquistas(): void {
    const jogo = this.jogoSelecionado();
    if (!jogo || !['sequencia-numerica', 'calculo-mental', 'forca'].includes(jogo.id) || !this.venceu) return;
    const recorde = carregarProgresso().recordes[`${jogo.id}:${this.dificuldade}`];
    const conquistas: string[] = [];
    if (!recorde || recorde.partidasConcluidas === 0) conquistas.push('Primeiro desafio');
    if (this.maiorSequencia >= 10) conquistas.push('Sequência de 10 acertos');
    if (this.acertos > 0 && this.erros === 0) conquistas.push('Precisão máxima');
    if (this.pontuacao > (recorde?.melhorPontuacao ?? 0)) conquistas.push('Novo recorde');
    if (jogo.id === 'forca' && this.modoPartida === 'desafio' && this.acertos >= 5) {
      conquistas.push('Mestre das palavras');
    }
    this.conquistasDesbloqueadas = conquistas;
  }

  palpitesOrdenadosContexto(): PalpiteContexto[] {
    return [...this.palpitesContexto()].sort((a, b) => b.proximidade - a.proximidade);
  }

  melhorPalpiteContexto(): PalpiteContexto | null {
    return this.palpitesOrdenadosContexto()[0] ?? null;
  }

  posicaoContexto(palpite: PalpiteContexto): number {
    return this.palpitesOrdenadosContexto().findIndex((item) => item.palavra === palpite.palavra) + 1;
  }

  larguraContexto(palpite: PalpiteContexto): number {
    const posicao = this.posicaoContexto(palpite);
    const total = this.palpitesOrdenadosContexto().length;
    if (posicao === 1) return 100;
    if (palpite.proximidade >= 80) return 82;
    if (palpite.proximidade >= 60) return 64;
    if (palpite.proximidade >= 40) return 46;
    if (posicao > Math.max(1, total * 0.7)) return 22;
    return 34;
  }

  classeContexto(palpite: PalpiteContexto): string {
    if (palpite.proximidade >= 80) return 'proxima';
    if (palpite.proximidade >= 50) return 'intermediaria';
    return 'distante';
  }

  revelarDicaContexto(): void {
    if (this.dicasContextoReveladas().length >= this.desafioContexto.dicas.length) return;
    const dica = this.desafioContexto.dicas[this.dicasContextoReveladas().length];
    if (dica) this.dicasContextoReveladas.update((dicas) => [...dicas, dica]);
  }

  dataContextoFormatada(): string {
    return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date());
  }
}
