export type Dificuldade = 'Fácil' | 'Médio' | 'Difícil';

export interface Jogo {
  id: string;
  titulo: string;
  categoria: string;
  descricao: string;
  dificuldade: Dificuldade;
  icone: string;
  cor: string;
  resposta?: string;
}

export const JOGOS: Jogo[] = [
  { id: 'caca-palavras', titulo: 'Caça-palavras', categoria: 'Linguagem', descricao: 'Encontre palavras escondidas em uma grade.', dificuldade: 'Fácil', icone: '🔎', cor: 'menta' },
  { id: 'encontre-numero', titulo: 'Encontre o Número', categoria: 'Atenção', descricao: 'Localize o número certo no meio da grade.', dificuldade: 'Médio', icone: '🔢', cor: 'azul' },
  { id: 'contexto', titulo: 'Contexto', categoria: 'Linguagem', descricao: 'Descubra a palavra com dicas de significado.', dificuldade: 'Médio', icone: '💬', cor: 'ceu' },
  { id: 'termo', titulo: 'Termo', categoria: 'Linguagem', descricao: 'Adivinhe uma palavra em poucas tentativas.', dificuldade: 'Difícil', icone: '🔤', cor: 'marinho' },
  { id: 'memoria', titulo: 'Jogo da Memória', categoria: 'Memória', descricao: 'Encontre todos os pares de cartas.', dificuldade: 'Fácil', icone: '🃏', cor: 'pessego' },
  { id: 'anagramas', titulo: 'Anagramas', categoria: 'Linguagem', descricao: 'Reorganize as letras para formar uma palavra.', dificuldade: 'Médio', icone: '🧩', cor: 'lavanda', resposta: 'LIVRO' },
  { id: 'sequencia-numerica', titulo: 'Sequência numérica', categoria: 'Raciocínio Lógico', descricao: 'Descubra qual número vem a seguir.', dificuldade: 'Médio', icone: '➕', cor: 'menta', resposta: '15' },
  { id: 'calculo-mental', titulo: 'Cálculo mental', categoria: 'Cálculo', descricao: 'Resolva a conta usando o raciocínio rápido.', dificuldade: 'Fácil', icone: '🧮', cor: 'pessego', resposta: '42' },
  { id: 'forca', titulo: 'Jogo da Forca', categoria: 'Linguagem', descricao: 'Descubra a palavra escolhendo letras.', dificuldade: 'Fácil', icone: '🎯', cor: 'rosa' },
];

export const CATEGORIAS_JOGOS = [
  'Memória',
  'Linguagem',
  'Raciocínio Lógico',
  'Cálculo',
  'Atenção',
];
