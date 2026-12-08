import {
  carregarPreferencias,
  carregarPreferenciasJogos,
  carregarProgresso,
  registrarResultado,
  salvarPreferenciasJogos,
} from './armazenamento-local';
import { vi } from 'vitest';

describe('Armazenamento local', () => {
  beforeEach(() => {
    const dados = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (chave: string) => dados.get(chave) ?? null,
      setItem: (chave: string, valor: string) => dados.set(chave, valor),
      clear: () => dados.clear(),
    });
    vi.stubGlobal('window', { dispatchEvent: vi.fn() });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('lê preferências e partidas já salvas no formato anterior', () => {
    const hoje = new Date().toISOString().slice(0, 10);
    localStorage.setItem('leftbrained-preferences', JSON.stringify({
      name: 'Usuária anterior',
      goal: 3,
      fontSize: 'large',
      contrast: true,
      simplified: false,
    }));
    localStorage.setItem('leftbrained-progress', JSON.stringify({
      history: [{ title: 'Caça-palavras', score: 80, accuracy: 100, date: '06/12/2026', duration: '00:45' }],
      completedGames: 4,
      totalScore: 320,
      todayCount: 2,
      day: hoje,
    }));

    expect(carregarPreferencias()).toEqual({
      nome: 'Usuária anterior',
      metaDiaria: 3,
      tamanhoFonte: 'grande',
      altoContraste: true,
      leituraSimplificada: false,
    });
    expect(carregarProgresso()).toEqual({
      historico: [{ titulo: 'Caça-palavras', pontuacao: 80, precisao: 100, data: '06/12/2026', duracao: '00:45' }],
      recordes: {},
      partidasConcluidas: 4,
      pontuacaoTotal: 320,
      partidasDeHoje: 2,
      dia: hoje,
    });
  });

  it('preserva o histórico anterior ao registrar uma nova partida em português', () => {
    localStorage.setItem('leftbrained-progress', JSON.stringify({
      history: [{ title: 'Contexto', score: 50, accuracy: 80, date: '06/12/2026', duration: '30s' }],
      completedGames: 1,
      totalScore: 50,
      todayCount: 1,
      day: new Date().toISOString().slice(0, 10),
    }));

    registrarResultado({ titulo: 'Termo', pontuacao: 70, precisao: 90, data: '06/12/2026', duracao: '25s' });

    expect(carregarProgresso()).toMatchObject({
      historico: [
        { titulo: 'Termo', pontuacao: 70 },
        { titulo: 'Contexto', pontuacao: 50 },
      ],
      partidasConcluidas: 2,
      pontuacaoTotal: 120,
    });
  });

  it('mantém recordes separados por jogo e dificuldade com estatísticas reais', () => {
    registrarResultado({
      titulo: 'Sequência numérica',
      jogoId: 'sequencia-numerica',
      dificuldade: 'Médio',
      pontuacao: 320,
      precisao: 90,
      acertos: 9,
      erros: 1,
      maiorSequencia: 6,
      tempoSegundos: 42,
      conquistas: ['Primeira vitória'],
      venceu: true,
      data: '07/12/2026',
      duracao: '42s',
    });

    expect(carregarProgresso().recordes['sequencia-numerica:Médio']).toEqual({
      melhorPontuacao: 320,
      melhorTempo: 42,
      maiorSequencia: 6,
      partidasConcluidas: 1,
    });
    expect(carregarProgresso().historico[0]?.conquistas).toEqual(['Primeira vitória']);
  });

  it('persiste e recupera as configurações compartilhadas dos jogos', () => {
    salvarPreferenciasJogos({ sonsAtivos: true, animacoesAtivas: false, intensidadeVisual: 'suave' });
    expect(carregarPreferenciasJogos()).toEqual({
      sonsAtivos: true,
      animacoesAtivas: false,
      intensidadeVisual: 'suave',
    });
  });
});
