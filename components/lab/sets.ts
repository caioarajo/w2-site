import type * as THREE from 'three';
import type { Model } from './kit';

type Item = { name: string; why: string; tap: string; light?: boolean };
type Set = { items: Item[]; groups: { name: string; from: number; to: number }[]; load(): Promise<((r: THREE.WebGLRenderer) => Model)[]> };

const w2Items: Item[] = [
  { name: 'Cubos de vidro', why: 'O mosaico da marca vira vidro de verdade e pinta a parede com luz colorida.', tap: 'Toque para espalhar os cubos', light: true },
  { name: 'Pixels', why: 'Milhares de ideias soltas que se organizam até virar a marca.', tap: 'Toque para desfazer e montar de novo' },
  { name: 'Ponto de vista', why: 'Peças soltas no espaço que só fazem sentido do ângulo certo. É o que a estratégia faz.', tap: 'Toque para mudar o ângulo', light: true },
  { name: 'Neon', why: 'O letreiro de fachada, a publicidade de rua que ninguém ignora.', tap: 'Toque para religar o letreiro' },
  { name: 'Luz do mosaico', why: 'As cores acesas no centro da marca iluminam tudo ao redor.', tap: 'Toque para soltar a luz' },
  { name: 'Bandeira', why: 'A marca em tecido, ao vento. Boa para eventos e campanhas.', tap: 'Toque para dar uma rajada' },
  { name: 'Vidro', why: 'Transparência e clareza. As cores da marca passam por dentro das letras.', tap: 'Toque para ondular o fundo' },
  { name: 'Metal líquido', why: 'Uma marca que se adapta sem perder a forma.', tap: 'Toque para lançar uma onda' },
  { name: 'Neon', why: 'O letreiro de fachada, a publicidade de rua que ninguém ignora.', tap: 'Toque para religar o letreiro' },
  { name: 'Painel de mídia', why: 'Quase 3 mil peças que viram e trocam a mensagem, como na mídia exterior.', tap: 'Toque para trocar a mensagem' },
  { name: 'Impressão CMYK', why: 'As quatro tintas da gráfica se alinham até formar a marca.', tap: 'Toque para separar as chapas', light: true },
  { name: 'Balão', why: 'Leve, festivo e impossível de não tocar. Bom para campanhas e eventos.', tap: 'Toque para soltar confete', light: true },
  { name: 'Estreia', why: 'Raios de luz de cinema: a marca como protagonista.', tap: 'Mova para guiar a luz' },
];

const lpItems: Item[] = [
  { name: 'Pétalas', why: 'A chuva de pétalas da saída dos noivos se junta e forma o monograma.', tap: 'Toque para soprar as pétalas' },
  { name: 'Jardim', why: 'O monograma floresce aos poucos, como a decoração no dia da festa.', tap: 'Toque para florescer de novo', light: true },
  { name: 'Alianças', why: 'Duas alianças entrelaçadas na letra L. O símbolo mais direto do que a LP faz.', tap: 'Toque para girar as alianças' },
  { name: 'Véu de seda', why: 'A seda marca o monograma e escorrega para revelar o ouro. O instante da surpresa.', tap: 'Toque para tirar ou pôr o véu' },
  { name: 'Lacre de cera', why: 'O sinete carimba o convite. Cuidado feito à mão em cada detalhe.', tap: 'Toque para carimbar de novo', light: true },
  { name: 'Vitral', why: 'A luz da igreja atravessa os vidros. Fala com quem sonha com um casamento católico.', tap: 'Toque para espalhar a luz' },
  { name: 'Luzes de festa', why: 'As lampadinhas acendem o monograma. É a hora da celebração.', tap: 'Toque para acender de novo' },
];

export const sets: Record<'w2' | 'lp', Set> = {
  w2: {
    items: w2Items,
    groups: [{ name: 'Logo atual', from: 0, to: 6 }, { name: 'Logo w2', from: 6, to: w2Items.length }],
    load: async () => { const [a, b] = await Promise.all([import('./wdois'), import('./models')]); return [...a.wdois, ...b.makers]; },
  },
  lp: { items: lpItems, groups: [{ name: 'LP', from: 0, to: lpItems.length }], load: async () => (await import('./lp')).lp },
};
