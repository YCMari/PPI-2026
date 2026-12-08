const desafios = {
  Fácil: [
    { resposta: 'OCEANO', enunciado: 'Descubra a palavra ligada ao mar e à água.', dicas: ['É uma imensa extensão de água salgada.', 'Abriga baleias, peixes e corais.'] },
    { resposta: 'JARDIM', enunciado: 'Descubra o lugar onde flores e plantas crescem.', dicas: ['Pode ter árvores, flores e um caminho.', 'É um espaço verde perto de casa.'] },
    { resposta: 'LIVRO', enunciado: 'Descubra o objeto que conta histórias.', dicas: ['Tem páginas e pode ser emprestado em uma biblioteca.', 'Você lê palavras e capítulos nele.'] },
  ],
  Médio: [
    { resposta: 'BIBLIOTECA', enunciado: 'Descubra o lugar associado à leitura e ao conhecimento.', dicas: ['É um espaço público de consulta.', 'Livros ficam organizados em estantes.'] },
    { resposta: 'BORBOLETA', enunciado: 'Descubra o animal que passa por uma transformação.', dicas: ['Começa a vida como lagarta.', 'Tem asas coloridas e visita flores.'] },
    { resposta: 'MONTANHA', enunciado: 'Descubra uma grande formação natural de terra.', dicas: ['Pode ter um pico e trilhas.', 'É mais alta que as áreas ao redor.'] },
  ],
  Difícil: [
    { resposta: 'ASTRONOMIA', enunciado: 'Descubra a ciência que observa o espaço.', dicas: ['Estuda corpos celestes e o universo.', 'Telescópios são instrumentos usados por essa ciência.'] },
    { resposta: 'FOTOSSINTESE', enunciado: 'Descubra o processo essencial para as plantas.', dicas: ['Acontece principalmente nas folhas.', 'Usa luz solar, água e gás carbônico.'] },
    { resposta: 'ARQUITETURA', enunciado: 'Descubra a área ligada à criação de espaços e edifícios.', dicas: ['Combina planejamento, técnica e criatividade.', 'Profissionais dessa área projetam construções.'] },
  ],
};

const proximidadesDemonstrativas = {
  OCEANO: { MAR: 94, PRAIA: 88, AGUA: 82, PEIXE: 72 },
  JARDIM: { FLOR: 91, PLANTA: 85, PARQUE: 73, GRAMA: 69 },
  LIVRO: { LEITURA: 91, PAGINA: 86, HISTORIA: 78, BIBLIOTECA: 72 },
  BIBLIOTECA: { LIVRO: 95, LEITURA: 89, ESTANTE: 82, ESCOLA: 63 },
  BORBOLETA: { LAGARTA: 92, ASA: 86, FLOR: 75, INSETO: 71 },
  MONTANHA: { PICO: 92, MORRO: 84, TRILHA: 75, PEDRA: 66 },
  ASTRONOMIA: { ESPACO: 94, PLANETA: 91, ESTRELA: 90, TELESCOPIO: 84 },
  FOTOSSINTESE: { PLANTA: 95, CLOROFILA: 89, LUZ: 84, FOLHA: 81 },
  ARQUITETURA: { EDIFICIO: 94, ARQUITETO: 90, PROJETO: 88, CASA: 72 },
};

function desafioDoDia(dificuldade, dataIso) {
  const desafiosDoNivel = desafios[dificuldade];
  if (!desafiosDoNivel) throw new TypeError('Dificuldade inválida.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dataIso)) throw new TypeError('Data inválida.');
  const data = new Date(`${dataIso}T00:00:00.000Z`);
  if (Number.isNaN(data.getTime()) || data.toISOString().slice(0, 10) !== dataIso) {
    throw new TypeError('Data inválida.');
  }
  const hojeIso = new Date().toISOString().slice(0, 10);
  if (dataIso > hojeIso) throw new TypeError('A data do desafio não pode estar no futuro.');
  const dia = Math.floor(data.getTime() / 86_400_000);
  const desafio = desafiosDoNivel[((dia % desafiosDoNivel.length) + desafiosDoNivel.length) % desafiosDoNivel.length];
  return desafio;
}

export function obterDesafioContexto(dificuldade, dataIso = new Date().toISOString().slice(0, 10)) {
  const desafio = desafioDoDia(dificuldade, dataIso);
  return { data: dataIso, enunciado: desafio.enunciado, dica: desafio.dicas[0] };
}

export function avaliarPalpiteContexto(dificuldade, palavra, tentativas, dataIso = new Date().toISOString().slice(0, 10)) {
  const desafio = desafioDoDia(dificuldade, dataIso);
  const normalizada = palavra.normalize('NFD').replace(/\p{M}/gu, '').toLocaleUpperCase('pt-BR');
  if (normalizada === desafio.resposta) {
    return { won: true, proximity: 100, correctWord: desafio.resposta, mode: 'demonstracao' };
  }
  const proximity = proximidadesDemonstrativas[desafio.resposta]?.[normalizada]
    ?? Math.max(8, 35 - tentativas.length * 4);
  return {
    won: false,
    proximity,
    hint: desafio.dicas[tentativas.length] ?? null,
    mode: 'demonstracao',
  };
}
