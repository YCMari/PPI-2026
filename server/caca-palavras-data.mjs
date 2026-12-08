export const temasCacaPalavras = {
  animais: {
    nome: 'Animais',
    palavras: ['CACHORRO', 'ELEFANTE', 'BORBOLETA', 'TARTARUGA', 'PINGUIM', 'GOLFINHO', 'GIRAFA', 'COELHO', 'RAPOSA', 'LEAO', 'TIGRE', 'URSO', 'LOBO', 'ZEBRA', 'PATO', 'GATO', 'CAVALO', 'ABELHA', 'CORUJA', 'MACACO'],
  },
  alimentos: {
    nome: 'Frutas e alimentos',
    palavras: ['ABACAXI', 'MORANGO', 'MELANCIA', 'LARANJA', 'BANANA', 'CEREJA', 'MANGA', 'PERA', 'UVA', 'MAMAO', 'PESSEGO', 'LIMAO', 'TOMATE', 'CENOURA', 'QUEIJO', 'ARROZ', 'FEIJAO', 'PIPOCA', 'BISCOITO', 'ABACATE'],
  },
  natureza: {
    nome: 'Natureza',
    palavras: ['MONTANHA', 'CACHOEIRA', 'FLORESTA', 'PLANETA', 'ESTRELA', 'OCEANO', 'NUVEM', 'VENTO', 'CHUVA', 'ARVORE', 'FOLHA', 'JARDIM', 'PRAIA', 'DESERTO', 'FLORES', 'PEDRA', 'RIACHO', 'CAMPO', 'RAIZ', 'SOL'],
  },
  profissoes: {
    nome: 'Profissões',
    palavras: ['PROFESSOR', 'ENGENHEIRO', 'ENFERMEIRO', 'BOMBEIRO', 'CIENTISTA', 'ARTISTA', 'COZINHEIRO', 'DENTISTA', 'MEDICO', 'PILOTO', 'PINTOR', 'MUSICO', 'JUIZ', 'ATOR', 'VETERINARIO', 'ARQUITETO', 'MOTORISTA', 'JARDINEIRO', 'PADEIRO', 'ESCRITOR'],
  },
  tecnologia: {
    nome: 'Tecnologia',
    palavras: ['COMPUTADOR', 'TECLADO', 'INTERNET', 'CELULAR', 'ROBOTICA', 'SENHA', 'ARQUIVO', 'PROGRAMA', 'DADOS', 'TELA', 'MOUSE', 'CAMERA', 'TABLET', 'CODIGO', 'DIGITAL', 'SISTEMA', 'REDE', 'APLICATIVO', 'NUVEM', 'PIXEL'],
  },
  ciencias: {
    nome: 'Ciências',
    palavras: ['BIOLOGIA', 'QUIMICA', 'FISICA', 'CELULA', 'ATOMO', 'ENERGIA', 'MOLECULA', 'ESQUELETO', 'PLANETA', 'ORBITA', 'GENETICA', 'MATERIA', 'OXIGENIO', 'GALAXIA', 'INERCIA', 'FOSSEIS', 'ECOSSISTEMA', 'GRAVIDADE', 'NEURONIO', 'PULMAO'],
  },
  geografia: {
    nome: 'Geografia',
    palavras: ['BRASIL', 'AMAZONAS', 'CONTINENTE', 'MONTANHA', 'OCEANO', 'CIDADE', 'PLANALTO', 'EQUADOR', 'EUROPA', 'AFRICA', 'ASIA', 'DESERTO', 'ILHA', 'FLORESTA', 'CAPITAL', 'RIO', 'VALE', 'REGIAO', 'MAPA', 'TERRA'],
  },
  cultura: {
    nome: 'Cultura geral',
    palavras: ['MUSEU', 'CULTURA', 'HISTORIA', 'CINEMA', 'TEATRO', 'LIVRO', 'MUSICA', 'PINTURA', 'DANCA', 'POESIA', 'FESTA', 'FANTASIA', 'FOTOGRAFIA', 'ESCULTURA', 'FOLCLORE', 'LEITURA', 'ORQUESTRA', 'DESENHO', 'ARTE', 'CANTIGA'],
  },
  cotidiano: {
    nome: 'Objetos do cotidiano',
    palavras: ['CADEIRA', 'GARRAFA', 'ESPELHO', 'JANELA', 'CADERNO', 'RELOGIO', 'CHAVE', 'LAMPADA', 'TESOURA', 'PANELA', 'MOCHILA', 'SAPATO', 'TOALHA', 'PRATO', 'COLHER', 'TELEFONE', 'TRAVESSEIRO', 'CARTEIRA', 'GUARDA', 'CANETA'],
  },
};

export function selecionarPalavrasCacaPalavras(temaId, dificuldade) {
  const tema = temasCacaPalavras[temaId];
  const configuracoes = {
    Fácil: { quantidade: 5, tamanho: 8 },
    Médio: { quantidade: 8, tamanho: 12 },
    Difícil: { quantidade: 12, tamanho: 15 },
  };
  const configuracao = configuracoes[dificuldade];
  if (!tema || !configuracao) throw new TypeError('Tema ou dificuldade inválidos.');
  const candidatas = [...new Set(tema.palavras)]
    .map((palavra) => palavra.normalize('NFD').replace(/\p{M}/gu, '').toLocaleUpperCase('pt-BR'))
    .filter((palavra) => palavra.length >= 3 && palavra.length <= configuracao.tamanho);
  for (let indice = candidatas.length - 1; indice > 0; indice -= 1) {
    const troca = Math.floor(Math.random() * (indice + 1));
    [candidatas[indice], candidatas[troca]] = [candidatas[troca], candidatas[indice]];
  }
  const selecionadas = candidatas.slice(0, configuracao.quantidade);
  if (selecionadas.length !== configuracao.quantidade) {
    throw new Error('O tema não possui palavras suficientes para esta dificuldade.');
  }
  return selecionadas;
}
