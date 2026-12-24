/* The six locks share a reversible move history. No saved game is changed here. */
(() => {
  'use strict';
  const names = [
    '萤火小路','松鼠的收藏','野餐果篮','引泉入林','点亮小屋','第一封信',
    '苔石弯道','叶下的秘密','兔子的订单','滴答水渠','风中的灯','云端邮差',
    '迷雾花园','寻宝图册','水果茶会','泉眼迷踪','夏夜星灯','森林驿站',
    '月光栈道','晚霞手札','丰收集市','回旋溪流','守夜人','山谷寄件人',
    '群星的轨迹','时光相册','庆典的果盘','天空瀑布','银河万盏','最后的邮包'
  ];
  const times = (n, fn) => Array.from({length:n}, (_,i) => fn(i));
  const neighbors = (s, i) => [
    i>=s.w ? i-s.w : -1, i%s.w!==s.w-1 ? i+1 : -1,
    i+s.w<s.h*s.w ? i+s.w : -1, i%s.w>0 ? i-1 : -1
  ];
  function shuffle(list, seed) {
    const a = [...list];
    for (let i=a.length-1; i>0; i--) {
      seed = (1664525*seed + 1013904223) >>> 0;
      const j = Math.floor(seed / 4294967296 * (i+1));
      [a[j], a[i]] = [a[i], a[j]];
    }
    return a;
  }
  function trail([w,h,first,dirs]) {
    const route = [first];
    for (const dir of dirs) {
      const pos = neighbors({w,h},route[route.length-1])['URDL'.indexOf(dir)];
      if (pos<0 || route.includes(pos)) throw new Error('Broken trail: '+dirs);
      route.push(pos);
    }
    return {w,h,route,first,end:route[route.length-1]};
  }

  // Path finding takes the player's route into account, even if it differs from the design.
  function pathNext(s) {
    const used = new Set(s.path);
    function search(at) {
      if (at===s.end) return used.size===s.route.length;
      for (const n of neighbors(s,at)) {
        if (used.has(n) || !s.route.includes(n)) continue;
        used.add(n);
        if (search(n)!==false) return n;
        used.delete(n);
      }
      return false;
    }
    return search(s.path[s.path.length-1]);
  }
  const path = {
    intro:'点相邻的石头，走遍每一块，最后到星星。只能上下左右走哦！',
    invalid:'只能走到旁边的石头。点走过的地方就能退回去。',
    create(t) {
      const map = trail([
        [3,3,0,'RRDLLDRR'],[4,3,0,'RRRDDLLULD'],[4,4,12,'UUURRRDDDLUULD'],
        [5,4,0,'DDDRURRULURRDDDL'],[5,5,0,'DDDDRRRRULUULDDLUUURRRD']
      ][t]);
      return {...map,path:[map.first]};
    },
    step(s,i) {
      const j = s.path.indexOf(i);
      if (j===s.path.length-1) return;
      if (j>=0) return {...s,path:s.path.slice(0,j+1)};
      if (!neighbors(s,s.path.at(-1)).includes(i) || !s.route.includes(i)) return;
      if (i===s.end && s.path.length+1!==s.route.length) return;
      return {...s,path:[...s.path,i]};
    },
    hint(s) {
      const at = pathNext(s);
      return at===false ? null : {at,msg:'先走发光的这一步。别让没走过的石头被隔开。'};
    },
    win:s=>s.path.at(-1)===s.end,
    progress:s=>s.path.length+' / '+s.route.length,
    render(s) {
      return grid(s,'path',i=>{
        if (!s.route.includes(i)) return hole();
        const j = s.path.indexOf(i), current = i===s.path.at(-1);
        let art = '';
        if (j>=0) {
          const dirs = neighbors(s,i);
          art = '<svg viewBox="0 0 100 100" class="swp-road">'+
            [s.path[j-1],s.path[j+1]].filter(k=>k!=null).map(k=>
              '<path d="M50 50 '+['V-13','H113','V113','H-13'][dirs.indexOf(k)]+'" />').join('')+'</svg>';
        }
        const near = neighbors(s,s.path.at(-1)).includes(i) && j<0;
        return cell(i,'stone '+(j>=0?'walked ':'')+(near?'near ':'')+(current?'here':''),
          art+(current ? icon('fox') : i===s.end ? icon('star') : '<i class="swp-dot"></i>'),
          current?'小狐狸':i===s.end?'终点星星':j>=0?'退到这里':'石头');
      });
    }
  };

  const pairs = ['leaf','star','mushroom','moon','apple','crystal','letter','drop','pear','fox'];
  const pairNames = ['叶子','星星','蘑菇','月亮','苹果','水晶','信封','水滴','梨子','小狐狸'];
  const memory = {
    intro:'每次翻两张，找出所有好朋友。记住它们藏在哪里！',
    invalid:'再翻一张没有配好的卡片吧。',
    create(t) {
      const [w,h] = [[4,2],[5,2],[4,3],[4,4],[5,4]][t];
      return {w,h,deck:shuffle(times(w*h,i=>Math.floor(i/2)), 379+t*123),up:[],done:[]};
    },
    step(s,i) {
      const up = s.up.length===2 ? [] : s.up;
      if (s.done.includes(i) || up.includes(i)) return;
      if (up.length && s.deck[up[0]]===s.deck[i]) return {...s,up:[],done:[...s.done,...up,i]};
      return {...s,up:[...up,i]};
    },
    hint(s) {
      if (s.up.length===1) {
        const at = s.deck.findIndex((v,i)=>v===s.deck[s.up[0]] && i!==s.up[0]);
        return {at,msg:'它的好朋友在这里！'};
      }
      return {at:s.deck.findIndex((_,i)=>!s.done.includes(i)), msg:'先翻这一张。再点一次提示，我就帮你找朋友！'};
    },
    win:s=>s.done.length===s.deck.length,
    progress:s=>s.done.length/2+' / '+s.deck.length/2,
    render(s) {
      return grid(s,'memory',i=>{
        const match = s.done.includes(i), face = s.up.includes(i) || match;
        return cell(i,'card '+(match?'matched':face?'face':'back'),
          face ? icon(pairs[s.deck[i]]) : icon('back'),
          face ? (match?'已配对':'')+pairNames[s.deck[i]] : '翻开卡片');
      });
    }
  };

  const fruitArt = ['apple','pear','grape','lemon','cherry','orange'];
  const fruitNames = ['苹果','梨子','葡萄','柠檬','樱桃','橙子'];
  function fruitRound(t,r) {
    const count = [2,3,3,4,4][t], max = [6,6,9,9,12][t];
    const w = t<2?3:t<4?4:5;
    const seed = t*242+r*331+191;
    const items = shuffle(times(max,i=>i+1),seed).slice(0,w*2);
    const goal = [[6,8,9],[9,11,14],[13,18,21],[16,20,23,26],[21,25,29,34]][t][r];
    return {w,h:2,t,r,count,items,goal,bag:[],total:3+(t>2?1:0)};
  }
  const mass = s => s.bag.reduce((n,i)=>n+s.items[i],0);
  function fruitSet(s,start=0,count=s.count,target=s.goal,chosen=[]) {
    if (!count) return target===0 ? chosen : null;
    for (let i=start;i<=s.items.length-count;i++) {
      const next = fruitSet(s,i+1,count-1,target-s.items[i],[...chosen,i]);
      if (next && s.bag.every(k=>next.includes(k))) return next;
    }
    return null;
  }
  const fruit = {
    intro:'按要求装水果，让数字加起来刚刚好。再点一次就能取出。',
    invalid:'篮子装满了。先取出一个，再试试看。',
    create:t=>fruitRound(t,0),
    step(s,i) {
      if (s.bag.includes(i)) return {...s,bag:s.bag.filter(k=>k!==i)};
      if (s.bag.length===s.count) return;
      const next = {...s,bag:[...s.bag,i]};
      if (next.bag.length===s.count && mass(next)===s.goal) {
        return s.r+1===s.total ? {...next,r:s.total} : fruitRound(s.t,s.r+1);
      }
      return next;
    },
    hint(s) {
      const set = fruitSet(s);
      if (!set) return {at:s.bag.at(-1),msg:'这些水果凑不出目标。先把发光的取出来吧。'};
      const at = set.find(i=>!s.bag.includes(i));
      return {at,msg:'还差 '+(s.goal-mass(s))+'。试着放入 '+s.items[at]+' 吧！'};
    },
    win:s=>s.r===s.total,
    progress:s=>'第 '+Math.min(s.total,s.r+1)+' / '+s.total+' 篮',
    render(s) {
      const sum = mass(s);
      return '<div class="swp-fruitbox"><div class="swp-order">'+icon('basket')+
        '<div>选 <b>'+s.count+'</b> 个　凑成 <b>'+s.goal+'</b></div></div>'+
        grid(s,'fruit',i=>{
          const art = (s.items[i]+s.r)%fruitArt.length;
          const picked = s.bag.includes(i);
          return cell(i,'produce '+(picked?'picked':''),icon(fruitArt[art])+'<b>'+s.items[i]+'</b>'+
            (picked?'<i>'+icon('check')+'</i>':''), (picked?'取出':'放入')+fruitNames[art]+s.items[i]);
        })+
        '<div class="swp-sum">'+times(s.count,i=>'<span>'+(s.items[s.bag[i]] || '·')+'</span>').join(' + ')+
        ' = <b class="'+(sum>s.goal || (s.bag.length===s.count && sum!==s.goal)?'off':'')+'">'+sum+'</b></div></div>';
    }
  };

  // Pipes use 0,1,2,3 for up, right, down, left. Each pipe has two openings.
  const ports = turn => turn<4 ? [turn,(turn+1)%4] : [turn-4,turn-2];
  const rotate = a=>a<4?(a+1)%4:a===4?5:4;
  function waterPath(s) {
    const wet = [];
    let i = s.first, dir = 3;
    while (i>=0 && !wet.includes(i)) {
      const open = ports(s.tiles[i]);
      if (!open.includes(dir)) break;
      wet.push(i);
      const out = open.find(k=>k!==dir);
      if (i===s.end && out===1) return {wet,win:true};
      i = neighbors(s,i)[out];
      dir = (out+2)%4;
    }
    return {wet,win:false};
  }
  const water = {
    intro:'点水管让它转弯，把左边的泉水送到右边的小芽。',
    create(t) {
      const m = trail([
        [3,3,0,'RDDR'],[4,3,0,'RDRDR'],[4,4,8,'RUURDDDR'],
        [5,4,10,'URURDDRUR'],[5,5,20,'UURURDDDRUUUURDDD']
      ][t]);
      const answer = times(m.w*m.h, i=>{
        const j = m.route.indexOf(i);
        if (j<0) return (i*17+t)%6;
        const adj = neighbors(m,i);
        const a = j===0?3:adj.indexOf(m.route[j-1]);
        const b = i===m.end?1:adj.indexOf(m.route[j+1]);
        return [0,1,2,3,4,5].find(k=>ports(k).includes(a) && ports(k).includes(b));
      });
      const tiles = answer.map((v,i)=>{
        const spins = (i*31+t*7+1)%4;
        for (let k=0;k<spins;k++) v=rotate(v);
        return v;
      });
      return {...m,answer,tiles};
    },
    step(s,i) {
      const tiles = [...s.tiles];
      tiles[i] = rotate(tiles[i]);
      return {...s,tiles};
    },
    hint(s) {
      const at = s.route.find(i=>s.tiles[i]!==s.answer[i]);
      let v=s.tiles[at],n=0;
      while (v!==s.answer[at]) { v=rotate(v); n++; }
      return {at,msg:'让水顺着管子流。发光的这格再转 '+n+' 次。'};
    },
    win:s=>waterPath(s).win,
    progress:s=>'泉水 → 小芽',
    render(s) {
      const flow = waterPath(s);
      return grid(s,'water',i=>{
        const order = flow.wet.indexOf(i), wet = order>=0;
        const turn = s.tiles[i];
        const entry = order>0 ? neighbors(s,i).indexOf(flow.wet[order-1]) : 3;
        const stream = ports(turn)[0]===entry?'swp-river':'swp-river swp-reverse';
        const d = turn<4 ? 'M50 0 V23 Q50 50 77 50 H100':'M50 0 V100';
        return cell(i,'pipe '+(wet?'wet':''),'<svg viewBox="0 0 100 100"><g transform="rotate('+
          (turn%4)*90+' 50 50)" fill="none"><path d="'+d+'" stroke="#183e42" stroke-width="43"/>'+
          '<path d="'+d+'" stroke="#c99552" stroke-width="36"/><path d="'+d+'" stroke="'+(wet?'#44ddff':'#526361')+
          '" stroke-width="23"/><path d="'+d+'" stroke="'+(wet?'#e7ffff':'#81928a')+'" stroke-width="5" '+
          (wet?'stroke-dasharray="10 9" class="'+stream+'"':'')+'/></g></svg>'+
          (i===s.first?'<i class="swp-in">'+icon('drop')+'<span>→</span></i>':'')+
          (i===s.end?'<i class="swp-out">'+icon('sprout')+'</i>':''),'转动水管'+(wet?'，已通水':''));
      });
    }
  };

  // Breadth-first search from all-on gives the shortest next move in any reachable state.
  const lightMaps = {};
  function lightMap(n) {
    if (lightMaps[n]) return lightMaps[n];
    const board = {w:n,h:n}, full=(1<<(n*n))-1;
    const masks = times(n*n,i => neighbors(board,i).reduce((m,j)=>j<0?m:m|(1<<j),1<<i));
    const next = new Int8Array(full+1).fill(-1), dist = new Uint8Array(full+1);
    const queue = [full];
    next[full]=-2;
    for (let j=0;j<queue.length;j++) {
      const cur = queue[j];
      masks.forEach((mask,i)=>{
        const v = cur^mask;
        if (next[v]!==-1) return;
        next[v]=i;
        dist[v]=dist[cur]+1;
        queue.push(v);
      });
    }
    return lightMaps[n]={masks,next,dist,full};
  }
  function lightRound(t,r) {
    const w=t>=3?4:3, depth=t+2+r;
    const {dist} = lightMap(w);
    const list=[];
    dist.forEach((d,i)=>{if(d===depth)list.push(i);});
    return {w,h:w,t,r,lit:list[Math.floor(list.length*(r ? 0.27 : 0.73))]};
  }
  const lights = {
    intro:'点一盏灯，它和上下左右的灯都会变。让每盏灯都亮起来！',
    create:t=>lightRound(t,0),
    step(s,i) {
      const lit=s.lit^lightMap(s.w).masks[i];
      return lit===lightMap(s.w).full && s.r===0 ? lightRound(s.t,1) : {...s,lit};
    },
    hint(s) {
      const {next,dist}=lightMap(s.w);
      return {at:next[s.lit],msg:'试试这盏灯。最快再点 '+dist[s.lit]+' 次就能点亮这一组！'};
    },
    win:s=>s.lit===lightMap(s.w).full,
    progress:s=>'第 '+(s.r+1)+' / 2 组',
    render(s) {
      return grid(s,'lights',i=>{
        const on = s.lit & (1<<i);
        return cell(i,'lamp '+(on?'lit':'dark'),icon('lamp'),on?'亮灯':'暗灯');
      });
    }
  };

  const postrooms = [
    ['F...','..B.','....','...*'],
    ['...*.','..B..','.....','F.B.*'],
    ['#..*.','..B..','...#.','.B...','...F*'],
    ['#..*..','..B...','*..B..','..B.#.','F.*...'],
    ['.#..*.','..B...','*.#B..','...B..','.*.F.#']
  ];
  function pushMove(s,i) {
    const dir=neighbors(s,s.fox).indexOf(i);
    if (i<0 || dir===-1 || s.wall.includes(i)) return;
    if (!s.box.includes(i)) return {...s,fox:i};
    const to=neighbors(s,i)[dir];
    if (to<0 || s.wall.includes(to) || s.box.includes(to)) return;
    return {...s,fox:i,box:s.box.map(j=>j===i?to:j)};
  }
  const delivered = s=>s.box.filter(i=>s.goal.includes(i)).length;
  function pushHint(s) {
    const key = p=>p.fox+':'+[...p.box].sort((a,b)=>a-b).join(',');
    const seen = new Set([key(s)]), queue = [{s,first:null}];
    for (let j=0;j<queue.length;j++) {
      const cur = queue[j];
      for (const i of neighbors(cur.s,cur.s.fox)) {
        const p = pushMove(cur.s,i);
        if (!p) continue;
        const id=key(p);
        if (seen.has(id)) continue;
        const first=cur.first??i;
        if (delivered(p)===s.box.length) return first;
        seen.add(id);
        queue.push({s:p,first});
      }
    }
    return null;
  }
  const post = {
    intro:'点小狐狸旁边的格子，把邮包推到星星上。只能推，不能拉。',
    invalid:'一次只能走一格或推一个邮包。卡住了可以退一步。',
    create(t) {
      const rows = postrooms[t], str=rows.join('');
      const find = c=>[...str].flatMap((v,i)=>v===c?[i]:[]);
      return {w:rows[0].length,h:rows.length,wall:find('#'),goal:find('*'),box:find('B'),fox:str.indexOf('F')};
    },
    step:pushMove,
    hint(s) {
      const at=pushHint(s);
      return at===null?null:{at,msg:s.box.includes(at)?'现在可以推这个邮包啦！':'小狐狸先走到这里。绕到邮包背后才能推哦。'};
    },
    win:s=>delivered(s)===s.box.length,
    progress:s=>delivered(s)+' / '+s.box.length,
    render(s) {
      return grid(s,'post',i=>{
        if (s.wall.includes(i)) return hole();
        const box=s.box.includes(i), goal=s.goal.includes(i), fox=s.fox===i;
        const near=!!pushMove(s,i);
        return cell(i,'post-tile '+(near?'near ':'')+(goal?'goal ':'')+(box && goal?'delivered':''),
          (goal?icon('star'):'')+(box?icon('crate'):fox?icon('fox'):!goal && near?'<i class="swp-dot"></i>':'')+
          (goal && box?'<i>'+icon('check')+'</i>':''), (fox?'小狐狸':box?'邮包':'空地')+(goal?'，星星':''));
      });
    }
  };
  const kinds = [path,memory,fruit,water,lights,post];

  // Run 'node puzzles.js' to replay all locks independently of the platform game.
  function verify() {
    return names.map((name,index)=>{
      const kind=kinds[index%kinds.length];
      let s=kind.create(Math.floor(index/kinds.length)), moves=0;
      if (kind.win(s)) throw Error(name+' starts solved');
      while (!kind.win(s)) {
        const hint=kind.hint(s);
        if (!hint || !(hint.at>=0 && hint.at<s.w*s.h)) throw Error(name+' has no hint');
        s=kind.step(s,hint.at);
        if (!s || ++moves>100) throw Error(name+' did not finish');
      }
      return name+' ('+moves+')';
    });
  }
  if (typeof window==='undefined') {
    console.log(verify().join('\n'));
    return;
  }

  const art = {
    fox:`<path fill="#ee7734" d="M10 28Q3 11 8 4Q14 3 25 15Q33 12 39 15Q52 2 56 4Q60 13 54 28L60 42L49 49Q43 56 32 58Q19 56 14 49L4 42Z"/>
      <path stroke="none" fill="#8e4233" d="M12 22L11 10L20 17ZM52 22L53 10L44 17Z"/>
      <path stroke="none" fill="#fff7d5" d="M9 41Q20 30 32 42Q45 30 55 41Q42 55 32 55Q21 54 9 41"/>
      <path fill="#47342e" d="M28 41Q32 39 36 41L32 45Z"/>
      <path fill="none" d="M22 30V34M42 30V34M32 45Q28 49 25 46M32 45Q36 49 39 46"/>
      <path stroke="#fff2bb" d="M30 20L28 24M35 20L33 24"/>`,
    star:`<path fill="#ffc332" stroke="#8a522a" d="M29 7Q32 1 35 7L42 21L57 23Q63 24 59 29L48 40L51 56Q51 61 46 58L32 51L18 58Q12 61 13 54L16 40L5 29Q1 24 7 23L22 21Z"/>
      <path stroke="none" fill="#fff39a" d="M32 10L39 25L55 27L42 36L45 49L32 42L19 49L22 36L10 27L25 25Z"/>
      <path fill="none" stroke="white" d="M20 29L27 28L30 21"/>`,
    leaf:`<path fill="#8dc944" d="M10 41C4 16 32 8 58 7C55 46 37 62 16 50Z"/>
      <path stroke="none" fill="#4da44c" d="M16 47L55 12Q47 54 16 47"/>
      <path fill="none" d="M6 58Q17 39 45 21M19 43L21 27M29 35H42"/>`,
    mushroom:`<path fill="#fff2bb" d="M24 29Q23 42 19 49C16 62 48 62 45 49L40 29Z"/>
      <path fill="#f85e41" d="M5 31C13 0 48 -2 59 31Q63 39 49 39H14Q0 39 5 31Z"/>
      <g stroke="none" fill="#fff4d2"><circle cx="17" cy="27" r="6"/><circle cx="34" cy="16" r="7"/><circle cx="47" cy="30" r="5"/></g>
      <path d="M27 45V47M37 45V47"/>`,
    moon:`<path fill="#f5ca52" d="M45 7C-3 2 -5 61 35 58Q52 57 59 40C29 55 17 13 45 7Z"/>
      <path fill="#ffed89" d="M46 14L50 22L57 25L50 28L46 36L42 28L35 25L42 22Z"/>`,
    apple:`<path fill="#f16348" d="M32 20C3 5 1 46 19 56Q24 59 32 56Q40 59 45 56C63 46 61 5 32 20Z"/>
      <path fill="#8abe40" d="M32 16Q33 1 52 6Q49 18 32 16Z"/>
      <path d="M32 22Q32 10 25 6" fill="none"/><path d="M22 25Q17 26 17 32" fill="none" stroke="#ffe3bf" stroke-width="5"/>`,
    crystal:`<path fill="#a47fe7" d="M8 24L19 9H45L56 24L32 57Z"/><path fill="#f3ddff" d="M8 24H56L45 9H19Z"/>
      <path fill="#d8baff" d="M21 24L32 9L43 24L32 57Z"/><path d="M21 24H43"/>`,
    letter:`<rect x="5" y="13" width="54" height="38" rx="6" fill="#ffdfa0"/>
      <path fill="#fff5da" d="M7 17L32 36L57 17Q57 13 52 13H12Q7 13 7 17Z"/>
      <circle fill="#ef8060" cx="32" cy="34" r="7"/>`,
    drop:`<path fill="#53dafa" d="M32 4C38 16 53 26 53 38A21 21 0 0 1 11 38C11 26 26 16 32 4Z"/>
      <path fill="none" stroke="white" stroke-width="5" d="M24 29Q19 34 20 41"/>`,
    sprout:`<path fill="#a2d945" d="M32 36Q2 38 5 14Q30 12 32 36ZM32 29Q30 6 59 6Q62 30 32 29Z"/>
      <path d="M32 54V29L47 17M32 36L17 24" fill="none"/><path fill="#c58e48" d="M9 57Q32 37 55 57Z"/>`,
    pear:`<path fill="#c8d747" d="M32 14C23 14 23 25 17 31C-10 61 74 74 47 31C41 26 42 14 32 14Z"/>
      <path fill="#62ab45" d="M31 15Q18 1 10 11Q16 20 31 15Z"/>
      <path fill="none" d="M32 15Q32 9 38 4"/><path d="M21 37L19 41" stroke="#fff8c1" stroke-width="5"/>`,
    grape:`<path fill="#6dc64e" d="M33 19Q32 5 55 5Q52 21 33 19Z"/><path fill="none" d="M33 19Q33 10 26 6"/>
      <g fill="#9962ce"><circle cx="32" cy="49" r="9"/><circle cx="23" cy="37" r="9"/><circle cx="41" cy="37" r="9"/><circle cx="16" cy="24" r="9"/><circle cx="32" cy="24" r="9"/><circle cx="48" cy="24" r="9"/></g>
      <path stroke="#fff3e1" d="M12 22L14 21M29 22L31 21M45 22L47 21"/>`,
    lemon:`<path fill="#ffdc37" d="M10 43Q8 22 36 13Q47 11 50 14Q61 12 55 23Q57 43 33 52L19 52Q6 59 10 43Z"/>
      <path fill="none" d="M20 32Q24 25 33 23" stroke="#fffcca" stroke-width="5"/>`,
    cherry:`<path fill="none" d="M17 40Q39 17 34 5L46 40"/><path fill="#57ac4a" d="M35 10Q28 24 11 12Q25 0 35 10Z"/>
      <circle cx="19" cy="41" r="13" fill="#c24155"/><circle cx="44" cy="45" r="13" fill="#ec424b"/>
      <path d="M13 37L16 35M38 41L41 39" stroke="#ffdddd"/>`,
    orange:`<circle cx="32" cy="36" r="22" fill="#ffab36"/><path d="M32 15Q27 1 11 7Q16 21 32 15Z" fill="#77b747"/>
      <path fill="none" d="M32 17L36 6"/><path stroke="#ffe3a7" d="M18 30L22 25" stroke-width="6"/>`,
    back:`<path d="M32 5L40 24L55 32L40 40L32 59L24 40L9 32L24 24Z" stroke="#fff4b7" fill="#6cb7aa"/>
      <path d="M32 23L37 32L32 41L27 32Z" stroke="none" fill="#ffdf8c"/>`,
    lamp:`<path d="M26 11A6 6 0 0 1 38 11" fill="none"/><path d="M14 21L22 12H42L50 21Z" fill="#f2ae43"/>
      <path fill="currentColor" d="M14 21L18 48Q32 53 46 48L50 21Z"/>
      <path fill="#f2ae43" d="M17 50H47V55H17Z"/><path d="M32 55V61"/>
      <path stroke="none" fill="#fff8cf" d="M32 23L36 31L43 35L36 39L32 47L28 39L21 35L28 31Z"/>`,
    crate:`<rect x="4" y="6" height="52" width="56" rx="6" fill="#c97e3c"/>
      <path fill="#efb260" d="M5 13H59V47H5Z"/><path d="M24 7H40V55H24Z" fill="#ffdf96"/>
      <path d="M4 27H60V38H4Z" fill="#dc6038"/><circle cx="32" cy="32" r="9" fill="#ffca5a"/>`,
    basket:`<path d="M13 29Q32 -7 51 29" fill="none" stroke-width="6"/><path fill="#d89342" d="M6 26H58L51 55H13Z"/>
      <path fill="#ffcf67" d="M4 24H60V32H4Z"/><path d="M22 38L23 49M32 38V49M42 38L41 49"/>`,
    check:'<path d="M10 32L25 47L54 16" stroke="currentColor" stroke-width="10" fill="none"/>',
    close:'<path d="M15 15L49 49M15 49L49 15" stroke="currentColor" stroke-width="9" fill="none"/>',
    undo:'<path d="M8 24H35C58 24 58 52 35 52H23M22 10L8 24L22 38" fill="none" stroke="currentColor" stroke-width="7"/>',
    reset:'<path d="M50 22A21 21 0 1 0 52 39M50 7V22H35" fill="none" stroke="currentColor" stroke-width="7"/>',
    hint:`<path d="M24 47Q24 43 18 37C-2 0 66 0 46 37Q40 43 40 47ZM26 55H38" fill="#ffec86" stroke="currentColor" stroke-width="5"/>
      <path d="M31 40V31L26 26M31 31L37 26" fill="none" stroke="currentColor" stroke-width="4"/>`
  };

  function icon(id) {
    return '<svg class="swp-art swp-'+id+'" aria-hidden="true" viewBox="0 0 64 64" fill="none" stroke="#48352a" stroke-linecap="round" stroke-linejoin="round" stroke-width="3">'+art[id]+'</svg>';
  }
  function cell(i,cls,content,label) {
    return '<button type="button" data-cell="'+i+'" aria-label="'+(i+1)+' 号，'+label+
      '" class="swp-cell '+cls+'">'+content+'</button>';
  }
  function hole() {
    return '<span class="swp-hole">'+icon('leaf')+'</span>';
  }
  function grid(s,cls,paint) {
    return '<div class="swp-grid swp-'+cls+'" style="--x:'+s.w+';--y:'+s.h+'">'+
      times(s.w*s.h,paint).join('')+'</div>';
  }

  let opened;
  function open(index,onWin,onCancel,sfx=()=>{}) {
    if (opened || !names[index]) return;
    const kind=kinds[index%kinds.length], initial=kind.create(Math.floor(index/kinds.length));
    const before=document.activeElement;
    const modal=opened=document.createElement('div');
    modal.className='swp';
    modal.tabIndex=-1;
    modal.setAttribute('role','dialog');
    modal.setAttribute('aria-modal','true');
    modal.setAttribute('aria-labelledby','swp-title');
    modal.innerHTML=`
      <div class="swp-panel">
        <div class="swp-head">
          <div class="swp-count">${icon('star')}<span></span></div>
          <h2 id="swp-title">${names[index]}</h2>
          <button type="button" data-act="close" aria-label="返回冒险">${icon('close')}</button>
        </div>
        <div class="swp-guide" role="status"></div>
        <div class="swp-stage">
          <div class="swp-scene"></div>
          <div class="swp-success">${icon('star')}解开啦！</div>
        </div>
        <div class="swp-controls">
          <button type="button" data-act="reset">${icon('reset')}重来</button>
          <button type="button" data-act="undo">${icon('undo')}退一步</button>
          <button type="button" data-act="hint">${icon('hint')}提示</button>
        </div>
      </div>`;
    document.body.appendChild(modal);
    const find=sel=>modal.querySelector(sel), scene=find('.swp-scene');
    const guide=find('.swp-guide'), count=find('.swp-count span'), undo=find('[data-act=undo]');
    const history=[];
    let state=initial, solved=false, keyboard=false;

    function clearHint() {
      const glow=find('.swp-glow');
      if (glow) glow.classList.remove('swp-glow');
    }
    function say(msg) {
      guide.textContent=msg || kind.intro;
      guide.classList.toggle('swp-help',!!msg);
    }
    function focus(i) {
      const el=find('[data-cell="'+i+'"]') || find('[data-cell]');
      if (el) el.focus({preventScroll:true});
    }
    function show(at) {
      clearHint();
      scene.innerHTML=kind.render(state);
      count.textContent=kind.progress(state);
      say();
      undo.disabled=!history.length;
      if (keyboard) focus(at);
      else modal.focus({preventScroll:true});
    }
    function close(won) {
      modal.remove();
      opened=null;
      before?.focus({preventScroll:true});
      (won?onWin:onCancel)?.();
    }
    function move(i) {
      const next=kind.step(state,i);
      if (!next) {
        if (kind===path && i===state.end) say('先走遍所有石头，最后再去拿星星！');
        else say(kind.invalid);
        return;
      }
      const previous=state;
      history.push(previous);
      state=next;
      show(i);
      solved=kind.win(state);
      if (solved) {
        modal.classList.add('swp-solved');
        say('做得好，机关打开了！');
        sfx('win');
        setTimeout(()=>close(true),1000);
        return;
      }
      let sound='tap';
      if (kind===fruit && state.r>previous.r) {
        sound='collect';
        say('装好一篮啦！看看下一个目标吧。');
      }
      if (kind===lights && state.r>previous.r) {
        sound='collect';
        say('第一组全亮了！再点亮第二组吧。');
      }
      if (kind===memory && state.done.length>previous.done.length) sound='collect';
      if (kind===post && delivered(state)>delivered(previous)) sound='collect';
      if (kind===path && state.path.length>previous.path.length) sound='collect';
      if (kind===fruit && state.bag.length===state.count) {
        say('现在是 '+mass(state)+'，目标是 '+state.goal+'。换个水果试试！');
      }
      const changed=find('[data-cell="'+i+'"]');
      changed?.classList.add('swp-pop');
      sfx(sound);
    }
    function command(act) {
      if (solved) return;
      sfx('tap');
      if (act==='close') return close(false);
      if (act==='hint') {
        clearHint();
        const h=kind.hint(state);
        const el=h ? find('[data-cell="'+h.at+'"]') : undo;
        el.classList.remove('swp-pop');
        el.classList.add('swp-glow');
        say(h ? h.msg : '这条路走不通了。退一步，再点提示吧。');
      } else if (act==='undo' && history.length) {
        state=history.pop();
        show();
      } else if (act==='reset') {
        state=initial;
        history.length=0;
        show();
      }
    }
    modal.addEventListener('pointerdown',()=>{keyboard=false;});
    modal.addEventListener('click',e=>{
      const button=e.target.closest('button');
      if (!button || solved || button.disabled) return;
      if (button.dataset.act) command(button.dataset.act);
      else move(Number(button.dataset.cell));
    });
    modal.addEventListener('keydown',e=>{
      e.stopPropagation();
      keyboard=true;
      if (solved || e.repeat) return;
      const dir=['ArrowUp','ArrowRight','ArrowDown','ArrowLeft'].indexOf(e.key);
      if (dir>=0) {
        e.preventDefault();
        if (kind===post || kind===path) {
          const here=kind===post?state.fox:state.path.at(-1);
          move(neighbors(state,here)[dir]);
        } else {
          const i=Number(document.activeElement?.dataset.cell);
          const j=neighbors(state,i)[dir];
          focus(j>=0?j:i);
        }
      } else if (e.key==='Escape') {
        e.preventDefault();
        command('close');
      } else if (e.key==='Tab') {
        const buttons=[...modal.querySelectorAll('button:enabled')];
        e.preventDefault();
        buttons[(buttons.indexOf(document.activeElement)+(e.shiftKey?-1:1)+buttons.length)%buttons.length].focus();
      }
    });
    show();
  }
  window.Puzzles={open,names};
})();
