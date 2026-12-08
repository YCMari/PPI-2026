export interface PalpiteContextoSalvo {
  palavra: string;
  proximidade: number;
}

type ArmazenamentoLocal = Pick<Storage, 'getItem' | 'setItem'>;
type HistoricoContexto = Record<string, PalpiteContextoSalvo[]>;

const CHAVE_HISTORICO_CONTEXTO = 'leftbrained-contexto-tentativas';

function obterArmazenamentoPadrao(): ArmazenamentoLocal | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch (erro) {
    console.warn('Não foi possível acessar o histórico local do Contexto.', erro);
    return null;
  }
}

function dataValida(data: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return false;
  const dataParseada = new Date(`${data}T00:00:00.000Z`);
  return Number.isFinite(dataParseada.getTime()) && dataParseada.toISOString().slice(0, 10) === data;
}

function palpitesValidos(valor: unknown): PalpiteContextoSalvo[] {
  if (!Array.isArray(valor)) return [];
  return valor.filter((item): item is PalpiteContextoSalvo => {
    if (!item || typeof item !== 'object') return false;
    const palpite = item as Record<string, unknown>;
    return typeof palpite['palavra'] === 'string'
      && typeof palpite['proximidade'] === 'number'
      && Number.isFinite(palpite['proximidade'])
      && palpite['proximidade'] >= 0
      && palpite['proximidade'] <= 100;
  });
}

export function carregarHistoricoContexto(armazenamento?: ArmazenamentoLocal): HistoricoContexto {
  const local = armazenamento ?? obterArmazenamentoPadrao();
  if (!local) return {};
  try {
    const valor: unknown = JSON.parse(local.getItem(CHAVE_HISTORICO_CONTEXTO) ?? '{}');
    if (!valor || typeof valor !== 'object' || Array.isArray(valor)) return {};
    return Object.fromEntries(
      Object.entries(valor as Record<string, unknown>)
        .filter(([data]) => dataValida(data))
        .map(([data, palpites]) => [data, palpitesValidos(palpites)]),
    );
  } catch (erro) {
    console.warn('Não foi possível carregar o histórico local do Contexto.', erro);
    return {};
  }
}

export function salvarHistoricoContexto(
  data: string,
  palpites: PalpiteContextoSalvo[],
  armazenamento?: ArmazenamentoLocal,
): void {
  if (!dataValida(data)) throw new TypeError('Data inválida para o histórico do Contexto.');
  const local = armazenamento ?? obterArmazenamentoPadrao();
  if (!local) return;
  try {
    local.setItem(CHAVE_HISTORICO_CONTEXTO, JSON.stringify({
      ...carregarHistoricoContexto(local),
      [data]: palpitesValidos(palpites),
    }));
  } catch (erro) {
    console.warn('Não foi possível salvar o histórico local do Contexto.', erro);
  }
}
