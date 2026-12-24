// A route is a sequence of landings. Capital letters mark unique encounters.
// n flat, u up, d down, t short step, b bonus upper route
// C moving cloud, M launch mushroom, H hedgehog, W updraft, F sinking
// island, I ice, V lift. * star, ! checkpoint, K puzzle, G exit.
(() => {
  const worlds = ['风车草甸','古树森林','落霞峡谷','水晶洞窟','雪绒山巅','星月天宫'];
  const letters = [
    '风车转起来了！风里飘来一封信，信上画着一棵大树。',
    '老树爷爷送来一片红叶，叶尖指向夕阳里的热气球。',
    '最后一只热气球落下了。咦，山洞里有什么在发光？',
    '水晶里的光变成一片雪花，带着阿栗飞向雪山。',
    '冰雪融化了！一座星光小桥，正通往月亮旁的宫殿。',
    '六座灯塔全都亮了！迷路的飞星回到了家。每当抬头望向夜空，阿栗都能看见朋友在眨眼睛。'
  ];
  const routes = [
    ['风从这里来','u* n d ! u* K n u d* n G'],
    ['白云小渡口','n C u* d ! C n K u* C d n* C G'],
    ['蘑菇的弹簧','u d M u* d ! n K M n* C d ! u* d G'],
    ['高处的礼物','t u d b* n ! C u d K b* d C ! M n* d G'],
    ['风车灯塔','C u* n d ! M n t d C K u b* d ! C C u* d n G'],
    ['刺刺的早晨','u H d n* ! H n u K H d ! u* C d H n* G'],
    ['树梢电梯','u V n* d ! t V H d K V u d ! b* n H V d* G'],
    ['苹果快递','H u d M n* ! C H n d K b* H t u d ! V C H n* G'],
    ['藤桥追逐','C H b* d ! H V n u d K H C n* t ! M H d C b* d G'],
    ['树屋灯塔','M u* d H C ! u V H d n K C H b* d ! V t H C u* d H G'],
    ['乘风练习','u W n* d ! W C u d n K W H t* ! u d W b* n G'],
    ['暖风滑梯','C u H d* ! W C C n d K M n* d V ! H W u* d C G'],
    ['彩球游行','H C u d ! V n* W C d K W b* d ! C M H d C n* W G'],
    ['峡谷来信','t u H d* ! W V d M n ! H b* u K d W C ! H C V u* d W G'],
    ['晚霞灯塔','W H C u* d ! M H n V d W K C b* d H ! V C W u* d H C G'],
    ['会下沉的岛','n F u* d ! F F n C H K F b* d ! V F t F n* C G'],
    ['流萤矿道','u F C d ! V F H n* d ! M F d K V u* C d ! H F F b* d G'],
    ['紫水晶回声','C F u* d H ! W F n V d K H F F ! C u* d M F ! W H b* n G'],
    ['地下暗河','V C H d ! F t F u* d ! W C b* H K M d F F ! C H V d W n* G'],
    ['晶石灯塔','F H u* C d ! V F W H d ! M C n K F H b* d C ! W F V H d n* F G'],
    ['冰面初体验','u I n* d ! I I C H d K M I n* d ! V I H C b* d G'],
    ['大雪纷飞','I F u* d C ! I H W n d ! V I F K I C u* d ! H M I d b* F G'],
    ['雪狐脚印','C I H n* d ! M I F H C ! W b* d K V I H C ! I u* d F F V G'],
    ['冰瀑登高','V I C u d ! H I W F n* ! M I V d K C I H b* ! F W C H I n* d G'],
    ['雪山灯塔','M I u* d H ! V F I W C d ! H b* I K C F H I ! W V F n* H d I G'],
    ['月牙长桥','u F C I H ! W C b* d F ! V H M C d K I u* d H ! W F C H b* d G'],
    ['星云滑道','W I H F n* ! V C I H d ! M F W n K H C b* I d ! F V H I n* W C G'],
    ['流星接力','F F C u* H d ! M V I H C ! W F b* d K C H I V d ! M F H n* W I F G'],
    ['天空的信箱','C I W H u* d ! F V H C I ! M n d F W K V H b* d I ! C F W C H d n* F G'],
    ['点亮星空','M u* d I H C ! W F V H C d ! I W H b* d F K C F M H I d ! V H F W n* C u d G']
  ];
  function build(index) {
    const [name,route] = routes[index], world = Math.floor(index/5);
    const platforms = [];
    let star = 0, y = 525, right = 0;
    for (const [i,token] of ('S '+route).split(' ').entries()) {
      const type = token[0], prev = platforms.at(-1);
      const r = (i*37+index*59)%97;
      let gap = 88 + world*11 + r%49;
      let w = 192 + r%78;
      if (type==='u') y-=85;
      if (type==='d') y+=88;
      if (type==='t') {w=150;y-=50;}
      if (type==='C'||type==='V') w=182;
      if (type==='H') w=364;
      if (type==='I') w=324;
      if (type==='F') w=212;
      if (type==='K'||type==='G'||type==='!') w=356;
      if (type==='M') {y=510;w=248;}
      if (prev?.type==='M') {y=325;gap=150;}
      if (type==='W') {w=254;gap=362;y-=75;}
      if (type==='b') {w=302;y=505;}
      if (type==='S') {gap=0;w=460;}
      if (type==='G') y+=48;
      y=Math.min(545,Math.max(322,y));
      if (prev && prev.type!=='M' && type!=='W') y=Math.max(prev.y-108,Math.min(prev.y+120,y));
      const x = right+gap;
      const p = {id:i,type,x,y,w,baseX:x,baseY:y,phase:r/16};
      if(token.endsWith('*')) p.star=star++;
      platforms.push(p);
      right = x+w;
    }
    return {index,name,world,platforms,width:right+60};
  }
  const api={worlds,routes,letters,build};
  if(typeof window==='undefined') module.exports=api;
  else window.Islands=api;
})();
