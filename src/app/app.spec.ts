import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter, Router } from '@angular/router';
import { Aplicacao } from './app';
import { rotas } from './rotas';
import { JOGOS } from './dados-jogos';
import { PaginaJogos } from './pagina-jogos/pagina-jogos';
import { Autenticacao } from './conta/autenticacao';
import { ConfigurarPerfil } from './conta/configurar-perfil';
import { Perfil } from './conta/perfil';
import { SessaoContaService, type UsuarioAutenticado } from './conta/sessao.service';
import { ContextoApi } from './contexto/contexto-api';
import { JogoMemoria } from './memoria/memoria';
import { Anagramas } from './anagramas/anagramas';
import { afterEach, vi } from 'vitest';

const vocabularioApiStub = {
  validarPalpite: async (word: string) => ({ valid: true, word }),
  avaliarPalpiteContexto: async (word: string) => {
    const encontrou = word.toLocaleUpperCase('pt-BR') === 'OCEANO';
    return {
      valid: true,
      word,
      won: encontrou,
      proximity: encontrou ? 100 : 36,
      correctWord: encontrou ? 'OCEANO' : undefined,
      hint: encontrou ? undefined : 'Use mais uma pista.',
    };
  },
  obterDesafioContexto: async (_difficulty: string, date: string) => ({
    data: date,
    enunciado: 'Descubra a palavra.',
    dica: 'Uma pista inicial.',
  }),
  obterPalavraDesafio: async (game: string) => ({
    termo: 'CASAS',
    forca: 'AÇÃO',
  }[game] ?? 'CASA'),
  obterDesafioForca: async (_difficulty: string, category: string, usedWords: string[] = []) => {
    const palavras = category === 'Frutas' ? ['MANGA', 'PERA'] : ['AÇÃO'];
    const word = palavras.find((palavra) => !usedWords.includes(palavra)) ?? palavras[0]!;
    return {
      word,
      category: category === 'Todas' ? 'Animais' : category,
      clue: 'Seres vivos de diferentes espécies.',
    };
  },
  obterPalavrasAnagramas: async () => ['LIVRO', 'FLOR', 'GATO', 'CASA'],
  obterPalavrasCacaPalavras: async () => ['GATO', 'FLOR', 'CASA', 'LIVRO', 'MANGA'],
};

describe('Aplicação', () => {
  let estrutura: ComponentFixture<Aplicacao>;
  let requisicoesHttp: HttpTestingController;

  beforeEach(async () => {
    const dadosSalvos = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (chave: string) => dadosSalvos.get(chave) ?? null,
      setItem: (chave: string, valor: string) => dadosSalvos.set(chave, valor),
      clear: () => dadosSalvos.clear(),
    });
    await TestBed.configureTestingModule({
      imports: [Aplicacao],
      providers: [
        provideRouter(rotas),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ContextoApi, useValue: vocabularioApiStub },
      ],
    }).compileComponents();
    estrutura = TestBed.createComponent(Aplicacao);
    estrutura.detectChanges();
    requisicoesHttp = TestBed.inject(HttpTestingController);
    requisicoesHttp.expectOne('/api/auth/session').flush({ user: null });
    await estrutura.whenStable();
    estrutura.detectChanges();
  });

  afterEach(() => {
    requisicoesHttp.verify();
    vi.unstubAllGlobals();
  });

  it('exibe as habilidades como cartões informativos e todos os jogos na página inicial', () => {
    const raiz = estrutura.nativeElement as HTMLElement;
    expect(raiz.textContent).toContain('Treine sua mente');
    expect(raiz.textContent).toContain('Jogos para todos os gostos');
    expect(raiz.querySelectorAll('.categorias button')).toHaveLength(0);
    expect(raiz.querySelectorAll('.inicio-jogos-grade .jogo-cartao')).toHaveLength(JOGOS.length);
    expect(raiz.querySelector('.conta-usuario')).toBeNull();
    expect(raiz.querySelector('.conta-acesso')?.textContent).toContain('Entrar ou cadastrar');
  });

  it('abre as rotas de cadastro e login com os campos correspondentes', async () => {
    const roteador = TestBed.inject(Router);

    await roteador.navigateByUrl('/criar-conta');
    estrutura.detectChanges();
    await estrutura.whenStable();
    let raiz = estrutura.nativeElement as HTMLElement;
    expect(raiz.querySelector('.autenticacao-cartao h1')?.textContent).toContain('Crie sua conta');
    expect(raiz.querySelector('#email-conta')).not.toBeNull();
    expect(raiz.querySelector('#confirmar-senha')).not.toBeNull();
    const paginaCadastro = estrutura.debugElement.query(By.css('app-autenticacao')).componentInstance as Autenticacao;
    paginaCadastro.formulario.controls.email.setValue('ana@example.com');
    paginaCadastro.formulario.controls.senha.setValue('senha-segura');
    expect(paginaCadastro.formulario.invalid).toBe(true);
    paginaCadastro.formulario.controls.confirmarSenha.setValue('senha-segura');
    expect(paginaCadastro.formulario.valid).toBe(true);
    paginaCadastro.formulario.controls.confirmarSenha.setValue('senha-diferente');
    expect(paginaCadastro.formulario.invalid).toBe(true);

    await roteador.navigateByUrl('/entrar');
    estrutura.detectChanges();
    await estrutura.whenStable();
    raiz = estrutura.nativeElement as HTMLElement;
    expect(raiz.querySelector('.autenticacao-cartao h1')?.textContent).toContain('Boas-vindas');
    expect(raiz.querySelector('#confirmar-senha')).toBeNull();
    const paginaLogin = estrutura.debugElement.query(By.css('app-autenticacao')).componentInstance as Autenticacao;
    paginaLogin.formulario.controls.email.setValue('ana@example.com');
    paginaLogin.formulario.controls.senha.setValue('senha-segura');
    expect(paginaLogin.formulario.valid).toBe(true);

    await roteador.navigateByUrl('/perfil');
    await estrutura.whenStable();
    expect(roteador.url).toContain('/entrar?returnUrl=%2Fperfil');
  });

  it('completa cadastro, perfil e edição mantendo a sessão isolada e atualizando o cabeçalho', async () => {
    const roteador = TestBed.inject(Router);
    const sessao = TestBed.inject(SessaoContaService);
    const usuarioInicial: UsuarioAutenticado = {
      id: 'conta-1',
      email: 'ana@example.com',
      username: 'Curiosa Raposa',
      avatar: '🦊',
      provider: 'email',
      profileComplete: false,
      createdAt: '2026-01-01T00:00:00.000Z',
    };
    const usuarioPronto = { ...usuarioInicial, profileComplete: true };

    await roteador.navigateByUrl('/criar-conta');
    estrutura.detectChanges();
    await estrutura.whenStable();
    const cadastro = estrutura.debugElement.query(By.css('app-autenticacao')).componentInstance as Autenticacao;
    cadastro.formulario.controls.email.setValue(usuarioInicial.email);
    cadastro.formulario.controls.senha.setValue('senha-segura');
    cadastro.formulario.controls.confirmarSenha.setValue('senha-segura');
    const cadastroEmCurso = cadastro.enviar();
    requisicoesHttp.expectOne('/api/auth/register').flush({ user: usuarioInicial });
    await cadastroEmCurso;
    estrutura.detectChanges();
    await estrutura.whenStable();

    expect(roteador.url).toBe('/configurar-perfil');
    const configuracao = estrutura.debugElement.query(By.css('app-configurar-perfil')).componentInstance as ConfigurarPerfil;
    expect(configuracao.formulario.controls.username.value).toBe(usuarioInicial.username);
    expect((estrutura.nativeElement as HTMLElement).querySelector('.avatar-previa')?.textContent).toContain('🦊');

    const puloEmCurso = configuracao.pular();
    const requisicaoPerfil = requisicoesHttp.expectOne('/api/auth/profile');
    expect(requisicaoPerfil.request.body).toEqual({ username: usuarioInicial.username, avatar: usuarioInicial.avatar });
    requisicaoPerfil.flush({ user: usuarioPronto });
    await puloEmCurso;
    estrutura.detectChanges();
    await estrutura.whenStable();
    expect(roteador.url).toBe('/perfil-pronto');

    await roteador.navigateByUrl('/perfil');
    estrutura.detectChanges();
    await estrutura.whenStable();
    let raiz = estrutura.nativeElement as HTMLElement;
    expect(raiz.querySelector('.perfil-identidade h2')?.textContent).toBe(usuarioInicial.username);
    expect(raiz.querySelector('.conta-usuario')?.textContent).toContain(usuarioInicial.username);

    const perfil = estrutura.debugElement.query(By.css('app-perfil')).componentInstance as Perfil;
    perfil.editar();
    perfil.formulario.controls.username.setValue('Ana Brilhante');
    perfil.formulario.controls.avatar.setValue('🐼');
    const salvamentoEmCurso = perfil.salvarAlteracoes();
    const requisicaoEdicao = requisicoesHttp.expectOne('/api/auth/profile');
    requisicaoEdicao.flush({ user: { ...usuarioPronto, username: 'Ana Brilhante', avatar: '🐼' } });
    await salvamentoEmCurso;
    estrutura.detectChanges();
    raiz = estrutura.nativeElement as HTMLElement;
    expect(raiz.querySelector('.conta-usuario')?.textContent).toContain('Ana Brilhante');
    expect(raiz.querySelector('.conta-usuario')?.textContent).toContain('🐼');

    const saidaEmCurso = perfil.sair();
    requisicoesHttp.expectOne('/api/auth/logout').flush({ ok: true });
    await saidaEmCurso;
    estrutura.detectChanges();
    expect(roteador.url).toBe('/');
    expect((estrutura.nativeElement as HTMLElement).querySelector('.conta-usuario')).toBeNull();
    expect(sessao.usuario()).toBeNull();
  });

  it('abre o catálogo e os jogos em rotas próprias', async () => {
    const roteador = TestBed.inject(Router);
    const seletorPorJogo: Record<string, string> = {
      'caca-palavras': 'app-caca-palavras',
      'encontre-numero': 'app-encontre-numero',
      contexto: 'app-contexto',
      termo: 'app-termo',
      memoria: 'app-jogo-memoria',
      anagramas: 'app-anagramas',
      'sequencia-numerica': 'app-sequencia-numerica',
      'calculo-mental': 'app-calculo-mental',
      forca: 'app-jogo-forca',
    };
    await roteador.navigateByUrl('/jogos');
    estrutura.detectChanges();
    await estrutura.whenStable();

    expect(roteador.url).toBe('/jogos');
    expect((estrutura.nativeElement as HTMLElement).textContent).toContain('Todos os jogos');
    expect((estrutura.nativeElement as HTMLElement).querySelectorAll('.jogo-cartao')).toHaveLength(
      9,
    );

    await roteador.navigateByUrl('/jogos/caca-palavras');
    estrutura.detectChanges();
    await estrutura.whenStable();

    const conteudo = (estrutura.nativeElement as HTMLElement).textContent ?? '';
    expect(roteador.url).toBe('/jogos/caca-palavras');
    expect(conteudo).toContain('Caça-palavras');
    expect(conteudo).toContain('Tema da rodada');

    for (const jogo of JOGOS) {
      await roteador.navigateByUrl(`/jogos/${jogo.id}`);
      estrutura.detectChanges();
      await estrutura.whenStable();

      expect(roteador.url).toBe(`/jogos/${jogo.id}`);
      const raiz = estrutura.nativeElement as HTMLElement;
      expect(raiz.textContent).toContain(jogo.titulo);
      expect(raiz.querySelector(seletorPorJogo[jogo.id])).not.toBeNull();
    }

    await roteador.navigateByUrl('/jogos/jogo-inexistente');
    estrutura.detectChanges();
    await estrutura.whenStable();
    expect(roteador.url).toBe('/');
  });

  it('inicia a Forca quando o desafio assíncrono carrega, sem interação adicional', async () => {
    const roteador = TestBed.inject(Router);
    await roteador.navigateByUrl('/jogos/forca');
    estrutura.detectChanges();
    await estrutura.whenStable();

    const raiz = estrutura.nativeElement as HTMLElement;
    raiz.querySelector<HTMLButtonElement>('.introducao-inicio')?.click();
    await estrutura.whenStable();

    expect(raiz.querySelector('.forca-teclado')).not.toBeNull();
    expect(raiz.querySelector('.introducao-inicio')).toBeNull();
  });

  it('inicia os jogos com tabuleiros e interações específicas', async () => {
    const roteador = TestBed.inject(Router);
    const raiz = estrutura.nativeElement as HTMLElement;
    const iniciarRodada = async (): Promise<void> => {
      raiz
        .querySelector<HTMLButtonElement>('.introducao-inicio, .preparacao-cartao .botao-principal')
        ?.click();
      await estrutura.whenStable();
      estrutura.detectChanges();
    };
    const botoesNumericos = (): HTMLButtonElement[] => [
      ...raiz.querySelectorAll<HTMLButtonElement>('.tabuleiro-celulas button'),
    ];
    const iniciarComDificuldade = async (nivel: string): Promise<void> => {
      raiz.querySelector<HTMLButtonElement>('[aria-label="Voltar ao início do jogo"]')?.click();
      estrutura.detectChanges();
      const seletor = raiz.querySelector<HTMLSelectElement>('#dificuldade-numero')!;
      seletor.value = nivel;
      seletor.dispatchEvent(new Event('change', { bubbles: true }));
      estrutura.detectChanges();
      await iniciarRodada();
    };
    const clicarNumero = (valor: number): void => {
      const botao = botoesNumericos().find((elemento) => Number(elemento.textContent) === valor);
      expect(botao).toBeDefined();
      botao?.click();
      estrutura.detectChanges();
    };

    await roteador.navigateByUrl('/jogos/encontre-numero');
    estrutura.detectChanges();
    await estrutura.whenStable();
    await iniciarRodada();
    expect(raiz.querySelectorAll('.tabuleiro-celulas button')).toHaveLength(100);
    expect(new Set(botoesNumericos().map((botao) => botao.textContent?.trim())).size).toBe(100);
    expect(raiz.querySelector('.nivel-previa')).toBeNull();
    expect(raiz.querySelectorAll('.controles-partida button')).toHaveLength(3);
    expect(raiz.querySelector('[aria-label="Voltar ao início do jogo"]')).not.toBeNull();
    expect(raiz.querySelector('.numero-alvo strong')?.textContent?.trim()).toBe('1');
    const distanciaSequencialMedia = (): number => {
      const posicoes = new Map(
        botoesNumericos().map((botao) => [
          Number(botao.textContent),
          { x: Number.parseFloat(botao.style.left), y: Number.parseFloat(botao.style.top) },
        ]),
      );
      let distanciaTotal = 0;
      for (let numero = 1; numero < 100; numero += 1) {
        const atual = posicoes.get(numero)!;
        const proximo = posicoes.get(numero + 1)!;
        distanciaTotal += Math.hypot(proximo.x - atual.x, proximo.y - atual.y);
      }
      return distanciaTotal / 99;
    };
    const distanciaFacil = distanciaSequencialMedia();
    expect(distanciaFacil).toBeLessThan(15);
    const numeroIncorreto = Number(
      botoesNumericos().find((botao) => Number(botao.textContent) !== 1)?.textContent,
    );
    clicarNumero(numeroIncorreto);
    expect(raiz.querySelector('.numero-alvo strong')?.textContent?.trim()).toBe('1');
    expect(raiz.querySelector('.status-item:nth-child(4) strong')?.textContent?.trim()).toBe('1');
    expect(raiz.querySelector('.retorno-numero.retorno-erro')).not.toBeNull();
    await new Promise((resolve) => setTimeout(resolve, 600));
    estrutura.detectChanges();
    expect(raiz.querySelector('.retorno-numero.retorno-erro')).not.toBeNull();
    clicarNumero(1);
    expect(raiz.querySelector('.numero-alvo strong')?.textContent?.trim()).toBe('2');
    expect(raiz.querySelector('.retorno-numero.retorno-erro')).toBeNull();
    expect(raiz.querySelector('.tabuleiro-celulas button.encontrado')?.textContent?.trim()).toBe(
      '1',
    );
    await iniciarComDificuldade('Médio');
    expect(raiz.querySelectorAll('.tabuleiro-celulas button')).toHaveLength(100);
    expect(distanciaSequencialMedia()).toBeLessThan(30);
    await iniciarComDificuldade('Difícil');
    const posicoesDificeis = botoesNumericos().map((botao) => ({
      valor: Number(botao.textContent),
      x: Number.parseFloat(botao.style.left),
      y: Number.parseFloat(botao.style.top),
    }));
    expect(posicoesDificeis).toHaveLength(100);
    expect(Math.max(...posicoesDificeis.map(({ valor }) => valor))).toBe(100);
    expect(distanciaSequencialMedia()).toBeGreaterThan(30);
    raiz.querySelector<HTMLButtonElement>('[aria-label="Voltar ao início do jogo"]')?.click();
    estrutura.detectChanges();
    expect(raiz.querySelector('.preparacao-cartao')).not.toBeNull();
    expect(raiz.querySelector('.status-partida')).toBeNull();

    await roteador.navigateByUrl('/jogos/contexto');
    estrutura.detectChanges();
    await estrutura.whenStable();
    await iniciarRodada();
    const pagina = estrutura.debugElement.query(By.css('app-contexto'))
      .componentInstance as PaginaJogos;
    pagina.resposta = 'PALAVRA';
    await pagina.enviarResposta();
    estrutura.detectChanges();
    expect(raiz.querySelectorAll('.contexto-dicas p').length).toBeGreaterThan(1);
    expect(raiz.querySelectorAll('.contexto-palpite')).toHaveLength(1);

    await roteador.navigateByUrl('/jogos/memoria');
    estrutura.detectChanges();
    await estrutura.whenStable();
    const tamanhoGrade = raiz.querySelector<HTMLSelectElement>('#tamanho-grade-memoria');
    if (tamanhoGrade) {
      expect([...tamanhoGrade.options].map((option) => option.value)).toEqual(['4', '6', '8', '10', '12', '14']);
      tamanhoGrade.value = '6';
      tamanhoGrade.dispatchEvent(new Event('change', { bubbles: true }));
      estrutura.detectChanges();
    }
    await iniciarRodada();
    expect(raiz.querySelectorAll('.memoria-grade button')).toHaveLength(36);
    const memoria = estrutura.debugElement.query(By.css('app-jogo-memoria')).componentInstance as JogoMemoria;
    memoria.voltarParaInicio();
    memoria.atualizarTamanhoGradeMemoria(14);
    await memoria.iniciarRodada();
    estrutura.detectChanges();
    expect(raiz.querySelectorAll('.memoria-grade button')).toHaveLength(196);

    await roteador.navigateByUrl('/jogos/anagramas');
    estrutura.detectChanges();
    await estrutura.whenStable();
    await iniciarRodada();
    const anagramas = estrutura.debugElement.query(By.css('app-anagramas')).componentInstance as Anagramas;
    expect(anagramas.posicionamentos.every((item) =>
      [...item.palavra].every((letra, indice) => {
        const linha = item.linha + (item.vertical ? indice : 0);
        const coluna = item.coluna + (item.vertical ? 0 : indice);
        return anagramas.gradeAnagrama[linha]?.[coluna] === letra;
      }),
    )).toBe(true);
    raiz.querySelector<HTMLButtonElement>('.anagrama-pecas button')?.click();
    estrutura.detectChanges();
    expect(raiz.querySelectorAll('.anagrama-resposta span')).toHaveLength(1);

    await roteador.navigateByUrl('/jogos/forca');
    estrutura.detectChanges();
    await estrutura.whenStable();
    await iniciarRodada();
    expect(raiz.querySelectorAll('.forca-teclado button')).toHaveLength(26);
    expect(raiz.querySelector('.forca-etapa svg')).not.toBeNull();
    const escolherLetra = (letra: string): void => {
      const botao = [...raiz.querySelectorAll<HTMLButtonElement>('.forca-teclado button')]
        .find((elemento) => elemento.textContent?.trim() === letra);
      expect(botao).toBeDefined();
      botao?.click();
      estrutura.detectChanges();
    };
    escolherLetra('A');
    const letrasDaPalavra = raiz.querySelectorAll('.forca-palavra span');
    expect(letrasDaPalavra[0]?.textContent?.trim()).toBe('A');
    expect(letrasDaPalavra[2]?.textContent?.trim()).toBe('Ã');
    expect(raiz.querySelector('.erros-contador')?.textContent).toContain('0 / 7');
    expect(raiz.querySelector('.forca-teclado button.correta')?.textContent?.trim()).toBe('A');
    escolherLetra('C');
    expect(letrasDaPalavra[1]?.textContent?.trim()).toBe('Ç');
    escolherLetra('O');
    expect(raiz.querySelector('.resultado-resumo')).not.toBeNull();
    expect(raiz.querySelector('.retorno')?.textContent).toContain('A palavra era AÇÃO.');
  });

  it('conclui uma rodada clássica de sequência com pontuação, histórico e recorde', async () => {
    const roteador = TestBed.inject(Router);
    await roteador.navigateByUrl('/jogos/sequencia-numerica');
    estrutura.detectChanges();
    await estrutura.whenStable();
    const jogo = estrutura.debugElement.query(By.css('app-sequencia-numerica'))
      .componentInstance as PaginaJogos;
    jogo.dificuldade = 'Fácil';
    jogo.modoPartida = 'classico';
    await jogo.iniciarRodada();

    expect(jogo.valoresSequencia().length).toBeGreaterThanOrEqual(4);
    expect(jogo.alternativasSequencia()).toHaveLength(4);
    for (let questao = 0; questao < 10; questao += 1) {
      jogo.resposta = String(jogo.respostaSequencia);
      await jogo.enviarResposta();
    }

    expect(jogo.finalizada).toBe(true);
    expect(jogo.venceu).toBe(true);
    expect(jogo.acertos).toBe(10);
    expect(jogo.maiorSequencia).toBe(10);
    expect(jogo.historicoRespostas()).toHaveLength(5);
    expect(jogo.conquistasDesbloqueadas).toContain('Sequência de 10 acertos');
    expect(jogo.recordePessoal()).toBe(jogo.pontuacao);
  });

  it('evolui a dificuldade no modo infinito e permite encerrar sem perder os pontos', async () => {
    const roteador = TestBed.inject(Router);
    await roteador.navigateByUrl('/jogos/calculo-mental');
    estrutura.detectChanges();
    await estrutura.whenStable();
    const jogo = estrutura.debugElement.query(By.css('app-calculo-mental'))
      .componentInstance as PaginaJogos;
    jogo.dificuldade = 'Fácil';
    jogo.modoPartida = 'infinito';
    await jogo.iniciarRodada();

    for (let questao = 0; questao < 3; questao += 1) {
      jogo.resposta = String(jogo.respostaCalculo);
      await jogo.enviarResposta();
    }
    expect(jogo.dificuldadeAtualPartida()).toBe('Médio');
    for (let questao = 0; questao < 3; questao += 1) {
      jogo.resposta = String(jogo.respostaCalculo);
      await jogo.enviarResposta();
    }
    expect(jogo.dificuldadeAtualPartida()).toBe('Difícil');
    expect(jogo.pontuacao).toBeGreaterThan(0);

    jogo.finalizarPartidaInfinita();
    expect(jogo.finalizada).toBe(true);
    expect(jogo.venceu).toBe(true);
    expect(jogo.pontuacao).toBeGreaterThan(0);
  });

  it('pausa a entrada e encerra o modo precisão ao atingir o limite de erros', async () => {
    const roteador = TestBed.inject(Router);
    await roteador.navigateByUrl('/jogos/sequencia-numerica');
    estrutura.detectChanges();
    await estrutura.whenStable();
    const jogo = estrutura.debugElement.query(By.css('app-sequencia-numerica'))
      .componentInstance as PaginaJogos;
    jogo.modoPartida = 'precisao';
    await jogo.iniciarRodada();

    jogo.alternarPausa();
    jogo.resposta = '-999';
    await jogo.enviarResposta();
    expect(jogo.tentativas).toBe(0);
    jogo.alternarPausa();

    for (let erro = 0; erro < 3; erro += 1) {
      jogo.resposta = '-999';
      await jogo.enviarResposta();
    }
    expect(jogo.erros).toBe(3);
    expect(jogo.finalizada).toBe(true);
    expect(jogo.venceu).toBe(false);
  });

  it('valida o modo por categoria da Forca, aplica dicas e ignora letras duplicadas', async () => {
    const roteador = TestBed.inject(Router);
    await roteador.navigateByUrl('/jogos/forca');
    estrutura.detectChanges();
    await estrutura.whenStable();
    const jogo = estrutura.debugElement.query(By.css('app-jogo-forca'))
      .componentInstance as PaginaJogos;
    jogo.modoPartida = 'categorias';
    jogo.categoriaForca = 'Frutas';
    await jogo.iniciarRodada();

    expect(jogo.palavraForca).toBe('MANGA');
    expect(jogo.categoriaPalavraForca).toBe('Frutas');
    jogo.revelarDicaForca();
    expect(jogo.dicasForcaReveladas).toHaveLength(1);
    expect(jogo.letraReveladaForca(jogo.dicasForcaReveladas[0]!)).toBe(true);
    jogo.escolherLetraForca('Z');
    jogo.escolherLetraForca('Z');
    expect(jogo.errosForca()).toBe(1);

    for (const letra of new Set(jogo.palavraForca.normalize('NFD').replace(/[\u0300-\u036f]/g, ''))) {
      if (!jogo.letraUsadaForca(letra)) jogo.escolherLetraForca(letra);
    }
    expect(jogo.finalizada).toBe(true);
    expect(jogo.venceu).toBe(true);
    expect(jogo.pontuacao).toBe(75);
  });

  it('exibe a palavra secreta encontrada em uma barra de 100%', async () => {
    const roteador = TestBed.inject(Router);
    const raiz = estrutura.nativeElement as HTMLElement;
    await roteador.navigateByUrl('/jogos/contexto');
    estrutura.detectChanges();
    await estrutura.whenStable();
    raiz.querySelector<HTMLButtonElement>('.introducao-inicio')?.click();
    await estrutura.whenStable();
    estrutura.detectChanges();

    const pagina = estrutura.debugElement.query(By.css('app-contexto'))
      .componentInstance as PaginaJogos;
    pagina.resposta = 'OCEANO';
    await pagina.enviarResposta();
    estrutura.detectChanges();

    const barraFinal = raiz.querySelector('.contexto-final-historico .contexto-palpite');
    expect(barraFinal?.textContent).toContain('OCEANO');
    expect(barraFinal?.textContent).toContain('100%');
  });
});
