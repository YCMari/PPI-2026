export interface ResultadoPartida {
  titulo: string;
  pontuacao: number;
  precisao: number;
  data: string;
  duracao: string;
  jogoId?: string;
  dificuldade?: string;
  acertos?: number;
  erros?: number;
  maiorSequencia?: number;
  tempoSegundos?: number;
  conquistas?: string[];
  venceu?: boolean;
  tempoMedioQuestao?: number;
  operacoes?: { tipo: string; tentativas: number; acertos: number }[];
}

export interface EstatisticaJogo {
  melhorPontuacao: number;
  melhorTempo: number;
  maiorSequencia: number;
  partidasConcluidas: number;
}

export interface ProgressoPartidas {
  historico: ResultadoPartida[];
  recordes: Record<string, EstatisticaJogo>;
  partidasConcluidas: number;
  pontuacaoTotal: number;
  partidasDeHoje: number;
  dia: string;
}

export interface PreferenciasJogadora {
  nome: string;
  metaDiaria: number;
  tamanhoFonte: string;
  altoContraste: boolean;
  leituraSimplificada: boolean;
}

export interface PreferenciasJogos {
  sonsAtivos: boolean;
  animacoesAtivas: boolean;
  intensidadeVisual: 'normal' | 'suave';
}

const CHAVE_PREFERENCIAS = 'leftbrained-preferences';
const CHAVE_PROGRESSO = 'leftbrained-progress';
const CHAVE_PREFERENCIAS_JOGOS = 'leftbrained-game-preferences';
const EVENTO_ATUALIZACAO_DO_PROGRESSO = 'leftbrained-progresso-atualizado';

function registroDe(valor: unknown): Record<string, unknown> {
  return valor && typeof valor === 'object' && !Array.isArray(valor)
    ? valor as Record<string, unknown>
    : {};
}

function numeroDe(registro: Record<string, unknown>, atual: string, antigo: string, padrao = 0): number {
  const valor = registro[atual] ?? registro[antigo];
  return typeof valor === 'number' && Number.isFinite(valor) ? valor : padrao;
}

function textoDe(registro: Record<string, unknown>, atual: string, antigo: string): string {
  const valor = registro[atual] ?? registro[antigo];
  return typeof valor === 'string' ? valor : '';
}

function lerResultado(valor: unknown): ResultadoPartida | null {
  const registro = registroDe(valor);
  const titulo = textoDe(registro, 'titulo', 'title');
  if (!titulo) return null;
  const resultado: ResultadoPartida = {
    titulo,
    pontuacao: numeroDe(registro, 'pontuacao', 'score'),
    precisao: numeroDe(registro, 'precisao', 'accuracy'),
    data: textoDe(registro, 'data', 'date'),
    duracao: textoDe(registro, 'duracao', 'duration'),
  };
  if (typeof registro['jogoId'] === 'string') resultado.jogoId = registro['jogoId'];
  if (typeof registro['dificuldade'] === 'string') resultado.dificuldade = registro['dificuldade'];
  if (typeof registro['acertos'] === 'number') resultado.acertos = registro['acertos'];
  if (typeof registro['erros'] === 'number') resultado.erros = registro['erros'];
  if (typeof registro['maiorSequencia'] === 'number') resultado.maiorSequencia = registro['maiorSequencia'];
  if (typeof registro['tempoSegundos'] === 'number') resultado.tempoSegundos = registro['tempoSegundos'];
  if (typeof registro['venceu'] === 'boolean') resultado.venceu = registro['venceu'];
  if (typeof registro['tempoMedioQuestao'] === 'number') resultado.tempoMedioQuestao = registro['tempoMedioQuestao'];
  if (Array.isArray(registro['operacoes'])) {
    resultado.operacoes = registro['operacoes'].flatMap((item) => {
      const operacao = registroDe(item);
      return typeof operacao['tipo'] === 'string'
        ? [{
          tipo: operacao['tipo'],
          tentativas: numeroDe(operacao, 'tentativas', 'attempts'),
          acertos: numeroDe(operacao, 'acertos', 'correctAnswers'),
        }]
        : [];
    });
  }
  if (Array.isArray(registro['conquistas'])) {
    resultado.conquistas = registro['conquistas'].filter((item): item is string => typeof item === 'string');
  }
  return resultado;
}

function lerRecordes(valor: unknown): Record<string, EstatisticaJogo> {
  const recordes = registroDe(valor);
  return Object.fromEntries(Object.entries(recordes).flatMap(([chave, valorRegistro]) => {
    const registro = registroDe(valorRegistro);
    if (!chave) return [];
    return [[chave, {
      melhorPontuacao: numeroDe(registro, 'melhorPontuacao', 'bestScore'),
      melhorTempo: numeroDe(registro, 'melhorTempo', 'bestTime'),
      maiorSequencia: numeroDe(registro, 'maiorSequencia', 'bestStreak'),
      partidasConcluidas: numeroDe(registro, 'partidasConcluidas', 'completedGames'),
    }]];
  }));
}

export function carregarPreferencias(): PreferenciasJogadora | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    const salvo = localStorage.getItem(CHAVE_PREFERENCIAS);
    if (!salvo) return null;
    const registro = registroDe(JSON.parse(salvo) as unknown);
    const metaDiaria = numeroDe(registro, 'metaDiaria', 'goal', numeroDe(registro, 'meta', 'goal', 1));
    const tamanhoAntigo = textoDe(registro, 'tamanhoFonte', 'fontSize');
    return {
      nome: textoDe(registro, 'nome', 'name'),
      metaDiaria,
      tamanhoFonte: tamanhoAntigo === 'large' ? 'grande' : tamanhoAntigo === 'xlarge' ? 'muito-grande' : tamanhoAntigo || 'normal',
      altoContraste: (registro['altoContraste'] ?? registro['contrast']) === true,
      leituraSimplificada: (registro['leituraSimplificada'] ?? registro['simplified']) === true,
    };
  } catch (erro) {
    console.warn('Não foi possível carregar as preferências locais do LeftBrained.', erro);
    return null;
  }
}

export function salvarPreferencias(preferencias: PreferenciasJogadora): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(CHAVE_PREFERENCIAS, JSON.stringify(preferencias));
  } catch (erro) {
    console.warn('Não foi possível salvar as preferências locais do LeftBrained.', erro);
  }
}

export function carregarPreferenciasJogos(): PreferenciasJogos {
  const padrao: PreferenciasJogos = {
    sonsAtivos: false,
    animacoesAtivas: true,
    intensidadeVisual: 'normal',
  };
  if (typeof localStorage === 'undefined') return padrao;
  try {
    const salvo = localStorage.getItem(CHAVE_PREFERENCIAS_JOGOS);
    if (!salvo) return padrao;
    const registro = registroDe(JSON.parse(salvo) as unknown);
    return {
      sonsAtivos: registro['sonsAtivos'] === true,
      animacoesAtivas: registro['animacoesAtivas'] !== false,
      intensidadeVisual: registro['intensidadeVisual'] === 'suave' ? 'suave' : 'normal',
    };
  } catch (erro) {
    console.warn('Não foi possível carregar as configurações dos jogos.', erro);
    return padrao;
  }
}

export function salvarPreferenciasJogos(preferencias: PreferenciasJogos): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(CHAVE_PREFERENCIAS_JOGOS, JSON.stringify(preferencias));
  } catch (erro) {
    console.warn('Não foi possível salvar as configurações dos jogos.', erro);
  }
}

export function carregarProgresso(): ProgressoPartidas {
  const hoje = new Date().toISOString().slice(0, 10);
  const padrao: ProgressoPartidas = {
    historico: [],
    recordes: {},
    partidasConcluidas: 0,
    pontuacaoTotal: 0,
    partidasDeHoje: 0,
    dia: hoje,
  };
  if (typeof localStorage === 'undefined') return padrao;
  try {
    const salvo = localStorage.getItem(CHAVE_PROGRESSO);
    if (!salvo) return padrao;
    const registro = registroDe(JSON.parse(salvo) as unknown);
    const dia = textoDe(registro, 'dia', 'day');
    const historico = registro['historico'] ?? registro['history'];
    return {
      historico: Array.isArray(historico)
        ? historico.map(lerResultado).filter((resultado): resultado is ResultadoPartida => resultado !== null).slice(0, 20)
        : [],
      recordes: lerRecordes(registro['recordes'] ?? registro['records']),
      partidasConcluidas: numeroDe(registro, 'partidasConcluidas', 'completedGames'),
      pontuacaoTotal: numeroDe(registro, 'pontuacaoTotal', 'totalScore'),
      partidasDeHoje: dia === hoje ? numeroDe(registro, 'partidasDeHoje', 'todayCount') : 0,
      dia: dia || hoje,
    };
  } catch (erro) {
    console.warn('Não foi possível carregar o progresso local do LeftBrained.', erro);
    return padrao;
  }
}

export function registrarResultado(resultado: ResultadoPartida): void {
  if (typeof localStorage === 'undefined') return;
  try {
    const progresso = carregarProgresso();
    const hoje = new Date().toISOString().slice(0, 10);
    const partidasDeHoje = progresso.dia === hoje ? progresso.partidasDeHoje + 1 : 1;
    const recordes = { ...progresso.recordes };
    if (resultado.jogoId && resultado.dificuldade) {
      const chave = `${resultado.jogoId}:${resultado.dificuldade}`;
      const recorde = recordes[chave] ?? {
        melhorPontuacao: 0,
        melhorTempo: 0,
        maiorSequencia: 0,
        partidasConcluidas: 0,
      };
      const tempo = resultado.tempoSegundos ?? 0;
      recordes[chave] = {
        melhorPontuacao: Math.max(recorde.melhorPontuacao, resultado.pontuacao),
        melhorTempo: resultado.venceu === true
          && tempo > 0
          && (recorde.melhorTempo === 0 || tempo < recorde.melhorTempo)
          ? tempo
          : recorde.melhorTempo,
        maiorSequencia: Math.max(recorde.maiorSequencia, resultado.maiorSequencia ?? 0),
        partidasConcluidas: recorde.partidasConcluidas + 1,
      };
    }
    localStorage.setItem(CHAVE_PROGRESSO, JSON.stringify({
      historico: [resultado, ...progresso.historico].slice(0, 20),
      recordes,
      partidasConcluidas: progresso.partidasConcluidas + 1,
      pontuacaoTotal: progresso.pontuacaoTotal + resultado.pontuacao,
      partidasDeHoje,
      dia: hoje,
    }));
    window.dispatchEvent(new Event(EVENTO_ATUALIZACAO_DO_PROGRESSO));
  } catch (erro) {
    console.warn('Não foi possível salvar o resultado da partida.', erro);
  }
}
