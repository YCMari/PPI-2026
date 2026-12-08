import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ContextoApi } from '../contexto/contexto-api';
import { CacaPalavras } from './caca-palavras';

describe('Caça-palavras', () => {
  let estrutura: ComponentFixture<CacaPalavras>;
  let componente: CacaPalavras;
  const palavrasPorNivel = {
    Fácil: ['GATO', 'FLOR', 'CASA', 'LIVRO', 'MANGA'],
    Médio: ['MONTANHA', 'FLORESTA', 'PLANETA', 'ESTRELA', 'NUVEM', 'VENTO', 'CHUVA', 'ARVORE'],
    Difícil: ['MONTANHA', 'CACHOEIRA', 'FLORESTA', 'PLANETA', 'ESTRELA', 'OCEANO', 'NUVEM', 'VENTO', 'CHUVA', 'ARVORE', 'JARDIM', 'DESERTO'],
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CacaPalavras],
      providers: [{
        provide: ContextoApi,
        useValue: { obterPalavrasCacaPalavras: async (_tema: string, dificuldade: keyof typeof palavrasPorNivel) => palavrasPorNivel[dificuldade] },
      }],
    }).compileComponents();
    estrutura = TestBed.createComponent(CacaPalavras);
    componente = estrutura.componentInstance;
    estrutura.detectChanges();
  });

  it('gera os tamanhos de tabuleiro e as quantidades de palavras por dificuldade', async () => {
    await componente.iniciarJogo();
    expect(componente.letrasTabuleiro()).toHaveLength(8 * 8);
    expect(componente.palavrasDesafio()).toHaveLength(5);

    componente.dificuldade.set('Médio');
    await componente.iniciarJogo();
    expect(componente.letrasTabuleiro()).toHaveLength(12 * 12);
    expect(componente.palavrasDesafio()).toHaveLength(8);

    componente.dificuldade.set('Difícil');
    await componente.iniciarJogo();
    expect(componente.letrasTabuleiro()).toHaveLength(15 * 15);
    expect(componente.palavrasDesafio()).toHaveLength(12);
  });

  it('posiciona todas as palavras da lista no tabuleiro gerado', async () => {
    componente.dificuldade.set('Difícil');
    componente.idTema.set('natureza');
    await componente.iniciarJogo();

    for (const palavra of componente.palavrasDesafio()) {
      expect(palavra.celulas.map((celula) => componente.letrasTabuleiro()[celula]).join('')).toBe(palavra.palavra);
    }
  });

  it('reconhece pelo teclado uma palavra selecionada ao contrário e mantém seu destaque', async () => {
    await componente.iniciarJogo();
    const palavra = componente.palavrasDesafio()[0];
    if (!palavra) throw new Error('O desafio gerado não contém palavras');
    const clique = new MouseEvent('click');

    componente.aoSelecionarPeloTeclado(clique, palavra.celulas[palavra.celulas.length - 1]!);
    componente.aoSelecionarPeloTeclado(clique, palavra.celulas[0]!);

    expect(componente.palavrasEncontradas().map((item) => item.palavra)).toContain(palavra.palavra);
    expect(componente.corCelula(palavra.celulas[0]!)).not.toBeNull();
  });
});
