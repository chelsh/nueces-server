// 색깔 + 동물 + 숫자3자리 조합으로 랜덤 유저 이름 생성
const COLORS = [
  'red',
  'blue',
  'green',
  'yellow',
  'purple',
  'orange',
  'pink',
  'brown',
  'black',
  'white',
  'gray',
  'cyan',
  'magenta',
  'lime',
  'navy',
  'teal',
  'silver',
  'gold',
];

const ANIMALS = [
  'dog',
  'cat',
  'fox',
  'bear',
  'lion',
  'tiger',
  'rabbit',
  'deer',
  'wolf',
  'eagle',
  'shark',
  'whale',
  'dolphin',
  'penguin',
  'koala',
  'panda',
  'chicken',
  'duck',
  'owl',
  'monkey',
  'elephant',
  'giraffe',
  'zebra',
  'horse',
];

export function generateRandomUsername(): string {
  const color = COLORS[Math.floor(Math.random() * COLORS.length)];
  const animal = ANIMALS[Math.floor(Math.random() * ANIMALS.length)];
  const number = Math.floor(Math.random() * 1000)
    .toString()
    .padStart(3, '0');

  return `${color}_${animal}_${number}`;
}
