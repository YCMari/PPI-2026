import { describe, expect, it } from 'vitest';
import { carregarHistoricoContexto, salvarHistoricoContexto } from './contexto-historico';

function criarArmazenamento() {
  const valores = new Map<string, string>();
  return {
    getItem: (chave: string) => valores.get(chave) ?? null,
    setItem: (chave: string, valor: string) => valores.set(chave, valor),
  };
}

describe('histórico local do Contexto', () => {
  it('preserva tentativas por data sem misturar desafios', () => {
    const armazenamento = criarArmazenamento();
    salvarHistoricoContexto('2026-12-06', [{ palavra: 'ARVORE', proximidade: 42 }], armazenamento);
    salvarHistoricoContexto('2026-12-07', [{ palavra: 'OCEANO', proximidade: 100 }], armazenamento);

    expect(carregarHistoricoContexto(armazenamento)).toEqual({
      '2026-12-06': [{ palavra: 'ARVORE', proximidade: 42 }],
      '2026-12-07': [{ palavra: 'OCEANO', proximidade: 100 }],
    });
  });

  it('ignora dados corrompidos ou palpites fora do formato esperado', () => {
    const armazenamento = criarArmazenamento();
    armazenamento.setItem('leftbrained-contexto-tentativas', JSON.stringify({
      '2026-12-07': [{ palavra: 'OCEANO', proximidade: 101 }, { palavra: 'MAR', proximidade: 90 }],
      'data-invalida': [{ palavra: 'X', proximidade: 50 }],
    }));

    expect(carregarHistoricoContexto(armazenamento)).toEqual({
      '2026-12-07': [{ palavra: 'MAR', proximidade: 90 }],
    });
  });
});
