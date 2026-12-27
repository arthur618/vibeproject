import {autumn, moon} from './biomes.mjs';

const meadow = {
  name: '晨露森林', image: 'assets/meadow.webp',
  path: [
    [107,456],[131,479],[177,489],[233,485],[295,470],[345,446],[372,416],
    [378,381],[358,308],[364,270],[387,239],[431,209],[477,191],[523,184],
    [578,187],[637,201],[690,224],[738,255],[767,290],[784,336],[781,386],
    [759,464],[763,502],[779,539],[817,577],[882,613],[953,637],[1024,649],
    [1093,652],[1179,637],[1244,618],[1293,591],[1334,556],[1359,517],
    [1382,449],[1403,423],[1459,382]
  ],
  slots: [
    [240,615],[227,292],[534,348],[586,546],[790,692],
    [926,260],[950,462],[1189,494],[1462,615]
  ]
};
import { EAST } from './east.mjs'
import { WEST } from './west.mjs'
const lands = [...EAST, ...WEST]
export const CHAPTERS = [
  { name:'初始林地', first:0, count:3, image:meadow.image },
  ...lands.map(({name,image},i)=>({name,image,first:3+i*5,count:5})),
]

// Remap the artwork, path, sockets and mascot together for flanking attacks.
// The second to fifth battles each close off different construction sites.
function battlefield(land,chapter,round) {
  const mirror = round === 1 || round === 3
  const point = ([x,y])=>[mirror ? 1672-x : x, y]
  const locked = [[], [1,6], [3,8], [0,4], [2]][round]
  return {
    ...land, chapter, mirror,
    slots: land.slots.filter((_,i)=>!locked.includes(i)).map(point),
    path: land.path.map(point),
    bee: point(land.bee),
  }
}
export const MAPS = [
  ...[meadow,autumn,moon].map(map=>({...map,chapter:0})),
  ...lands.flatMap((land,i)=>Array.from({length:5},(_,round)=>battlefield(land,i+1,round)))
]
