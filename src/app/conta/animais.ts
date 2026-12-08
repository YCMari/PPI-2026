export const AVATARES_ANIMAIS = [
  { emoji: '🐱', nome: 'Gato' },
  { emoji: '🐶', nome: 'Cachorro' },
  { emoji: '🦊', nome: 'Raposa' },
  { emoji: '🐼', nome: 'Panda' },
  { emoji: '🐨', nome: 'Coala' },
  { emoji: '🦉', nome: 'Coruja' },
  { emoji: '🐸', nome: 'Sapo' },
  { emoji: '🐢', nome: 'Tartaruga' },
  { emoji: '🦁', nome: 'Leão' },
  { emoji: '🐧', nome: 'Pinguim' },
  { emoji: '🐰', nome: 'Coelho' },
  { emoji: '🐻', nome: 'Urso' },
  { emoji: '🐯', nome: 'Tigre' },
  { emoji: '🐬', nome: 'Golfinho' },
  { emoji: '🦋', nome: 'Borboleta' },
  { emoji: '🦄', nome: 'Unicórnio' },
] as const;

export function nomeDoAnimal(emoji: string): string {
  return AVATARES_ANIMAIS.find((animal) => animal.emoji === emoji)?.nome ?? 'Animal';
}

export function sortearOutroAnimal(atual: string): string {
  const opcoes = AVATARES_ANIMAIS.filter((animal) => animal.emoji !== atual);
  return opcoes[Math.floor(Math.random() * opcoes.length)]!.emoji;
}
