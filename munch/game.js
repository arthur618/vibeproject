'use strict';

const $ = id => document.getElementById(id);
const icon = (name, cls = '') => `<svg aria-hidden="true" class="${cls}"><use href="#${name}"/></svg>`;
const picture = (name, alt = '') => `<img src="art/${name}.webp" alt="${alt}" draggable="false">`;
const listenLabel = label => icon('sound') + '<span>' + label + '</span>';
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const panel = $('panel');
const storageKey = 'munch-english-v1';
const data = {
  day:0, progress:days.map(() => 0), stickers:[], found:[], review:[],
  auto:true, slow:false, ears:false
};

function restore() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (!saved || !Number.isInteger(saved.day) || !days[saved.day]) return;
    data.day = saved.day;
    for (const key of ['auto','slow','ears']) {
      if (typeof saved[key] === 'boolean') data[key] = saved[key];
    }
    for (const key of ['found','review','stickers']) {
      if (Array.isArray(saved[key])) data[key] = saved[key].filter(item =>
        key === 'stickers' ? Number.isInteger(item) && days[item] : Object.hasOwn(words, item));
    }
    data.progress = days.map((_,i) => {
      const n = saved.progress?.[i];
      return Number.isInteger(n) && n >= 0 && n <= 6 ? n : 0;
    });
  } catch { /* Storage may be disabled in private browsing. */ }
}

let noticeTimer;
function notice(text) {
  $('notice').textContent = text;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => $('notice').textContent = '', 2600);
}

function save() {
  try {localStorage.setItem(storageKey, JSON.stringify(data))}
  catch {notice('浏览器未开启本地存储，这次进度只能暂存在页面里。')}
}

function shuffle(list) {
  const copy = list.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i+1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const player = new Audio();
let playing;
function stop() {
  player.pause();
  player.onended = player.onerror = null;
  playing?.classList.remove('playing');
  playing = null;
}

function play(key, button, onError) {
  stop();
  playing = button;
  button?.classList.add('playing');
  player.src = 'audio/' + key + '.mp3';
  player.playbackRate = data.slow ? .78 : 1;
  player.onended = stop;
  const fail = () => {
    if (player.onerror !== fail) return;
    stop();
    if (onError) onError();
    else notice('语音暂时无法播放，请检查设备声音或稍后再试。');
  };
  player.onerror = fail;
  player.play().catch(fail);
}

let order, remaining, hint, attempts, busy = false;
const day = () => days[data.day];
const score = () => Math.min(5, data.progress[data.day]);
const finished = () => data.progress[data.day] === 6;
const sentence = question => question.english.replace(/\*([^*]+)\*/g,'<em>$1</em>');

function listen() {
  play(order.audio, $('listen'), () => {
    $('clue').textContent = '点「听一听」再试，或看英文选食物。';
    showEnglish();
  });
}

function paintStars() {
  $('dayLabel').textContent = '第 ' + (data.day+1) + ' 天';
  $('days').setAttribute('aria-label', `第 ${data.day+1} 天，已得 ${score()} 颗星，切换关卡`);
  $('stars').innerHTML = Array.from({length:5}, (_,i) =>
    icon('star', 'star' + (i < score() ? ' earned' : ''))).join('');
}

function showEnglish() {
  $('order').className = order.english.length > 31 ? 'long' : '';
  $('order').innerHTML = sentence(order);
}

function displayOrder() {
  if (data.ears && !hint) {
    $('order').className = 'hideText';
    $('order').textContent = '听听我想吃什么？';
  } else showEnglish();
  $('clue').textContent = hint ? order.chinese : '';
  $('hint').querySelector('span').textContent = hint ? '收起' : '提示';
  $('hint').setAttribute('aria-expanded', String(hint));
}

function portions() {
  const pending = remaining.slice();
  $('morsels').innerHTML = order.meal.length === 1 ? '' : order.meal.map(food => {
    const i = pending.indexOf(food);
    if (i < 0) return '<span class="portion done">' + picture(food,words[food]) + '</span>';
    pending.splice(i,1);
    return '<span class="portion">?</span>';
  }).join('');
}

function drawMenu(items) {
  $('menu').innerHTML = items.map(food =>
    `<button class="food" data-word="${food}" lang="en">${picture(food)}<span>${food}</span></button>`
  ).join('');
}

function render(speak = false, arriving = false) {
  const guest = day();
  order = orders[5*data.day + Math.min(4,score())];
  remaining = order.meal.slice();
  hint = false;
  attempts = 0;
  $('monster').src = 'art/m' + data.day + '.webp';
  $('monster').alt = $('guestName').textContent = guest.name;
  document.documentElement.style.setProperty('--guest', guest.color);
  $('guest').className = arriving ? 'arrive' : '';
  $('tip').textContent = order.meal.length > 1
    ? (data.day === 4 ? '听清数量，同一种食物可以喂好几次！' : '找出两种食物，先喂哪种都可以！')
    : (data.day === 5 ? '猜一猜，哪种食物符合线索？' : '点击或拖动食物，喂给 ' + guest.name + ' 吧！');
  paintStars();
  displayOrder();
  portions();
  drawMenu(guest.menu ? guest.menu.split(' ') : shuffle([...new Set(order.meal), ...order.extras.split(' ')]));
  if (score() === 5) {
    if (finished()) celebrate();
    else puzzle();
  } else if (speak && data.auto) listen();
}

function toReview() {
  data.review = [...new Set([...data.review, ...remaining])];
  save();
}

$('hint').onclick = () => {
  if (busy) return;
  hint = !hint;
  if (hint) toReview();
  displayOrder();
};
$('listen').onclick = () => {if (!busy) listen()};

function animateGuest(action) {
  $('guest').className = '';
  void $('guest').offsetWidth;
  $('guest').classList.add(action);
}

function mouth() {
  const box = $('guest').getBoundingClientRect();
  return {x:box.left + box.width * (data.day === 0 ? .53 : .5), y:box.top + box.height * .60};
}

function sparkle() {
  if (reduced.matches) return;
  const {x,y} = mouth();
  for (let i=0; i<12; i++) {
    const angle = i * Math.PI/6;
    const r = $('guest').offsetWidth * (.36 + Math.random()*.24);
    const el = document.createElement('span');
    el.innerHTML = icon('star','particle');
    const star = el.firstChild;
    Object.assign(star.style,{left:x+'px',top:y+'px'});
    document.body.append(star);
    star.animate([
      {transform:'scale(.2)',opacity:0},
      {opacity:1,offset:.18},
      {transform:`translate(${r*Math.cos(angle)}px,${r*Math.sin(angle)-60}px) rotate(120deg)`,opacity:0}
    ], {duration:700 + Math.random()*300, easing:'ease-out'}).onfinish = () => star.remove();
  }
}

function floatingFood(card) {
  const img = card.querySelector('img').cloneNode();
  img.className = 'flying';
  document.body.append(img);
  return img;
}

async function deliver(card, dragged) {
  if (reduced.matches) {dragged?.remove(); return}
  const img = dragged || floatingFood(card);
  const from = (dragged || card).getBoundingClientRect();
  const startX = from.left + from.width/2, startY = from.top + from.height/2;
  const {x,y} = mouth();
  img.style.left = startX+'px';
  img.style.top = startY+'px';
  const dx = x-startX, dy = y-startY;
  const animation = img.animate([
    {transform:'translate(-50%, -50%)'},
    {transform:`translate(calc(-50% + ${dx*.47}px),calc(-50% + ${dy*.6-(dragged?5:65)}px)) rotate(-20deg)`},
    {transform:`translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px)) scale(.08)`}
  ], {duration:dragged ? 230 : 460, easing:'ease-in-out'});
  await animation.finished;
  img.remove();
}

async function serve(card, dragged) {
  if (busy || panel.open || score() === 5) {dragged?.remove(); return}
  busy = true;
  const food = card.dataset.word;
  const position = remaining.indexOf(food);
  play(food);
  if (position === -1) {
    dragged?.remove();
    attempts++;
    toReview();
    animateGuest('shake');
    card.classList.add('retry','shake');
    $('clue').textContent = `这是 ${food}（${words[food]}），再试试！`;
    if (attempts > 1) {
      showEnglish();
      $('menu').querySelector('[data-word="'+remaining[0]+'"]').classList.add('cued');
    }
    await sleep(850);
    card.classList.remove('retry','shake');
    if (hint) $('clue').textContent = order.chinese;
  } else {
    await deliver(card, dragged);
    animateGuest('munch');
    remaining.splice(position,1);
    menu.querySelectorAll(".cued").forEach(el=>el.classList.remove("cued"));
    portions();
    if (!data.found.includes(food)) data.found.push(food);
    save();
    if (remaining.length) {
      $('clue').textContent = `吃到了${words[food]}！还差 ${remaining.length} 份哦。`;
      await sleep(270);
    } else {
      sparkle();
      data.progress[data.day]++;
      paintStars();
      save();
      $('order').className = '';
      $('order').textContent = ['Yummy!', 'Great!', 'Thank you!', 'Delicious!', 'Perfect!'][score()-1];
      $('clue').textContent = [...new Set(order.meal)].map(w=>w+' · '+words[w]).join('　');
      await sleep(1450);
      render(true);
    }
  }
  busy = false;
}

// 拖动由指针事件处理，轻触和键盘都走原生 click。
let drag;
const menu = $('menu');
function release() {
  drag?.card.classList.remove('dragging');
  $('guest').classList.remove('over');
  drag = null;
}
function overGuest(event) {
  const r = $('guest').getBoundingClientRect();
  return event.clientX>=r.left && event.clientX<=r.right &&
    event.clientY>=r.top && event.clientY<=$('menu').getBoundingClientRect().top;
}
menu.onpointerdown = e => {
  const card = e.target.closest('.food');
  if (drag || busy || !card || e.button !== 0 || !e.isPrimary) return;
  drag = {card, id:e.pointerId, x:e.clientX, y:e.clientY};
  card.setPointerCapture(e.pointerId);
};
menu.onpointermove = e => {
  if (drag?.id !== e.pointerId) return;
  if (!drag.img && Math.hypot(e.clientX-drag.x, e.clientY-drag.y)>9) {
    drag.img = floatingFood(drag.card);
    drag.card.classList.add('dragging');
  }
  if (drag.img) {
    Object.assign(drag.img.style,{left:e.clientX+'px',top:e.clientY+'px',transform:'translate(-50%,-50%)'});
    $('guest').classList.toggle('over',overGuest(e));
  }
};
let ignoreClick = false;
menu.onpointerup = e => {
  if (drag?.id !== e.pointerId) return;
  const {card,img} = drag;
  release();
  if (img) {
    ignoreClick = true;
    setTimeout(()=>ignoreClick=false, 0);
    if (overGuest(e)) serve(card,img);
    else img.remove();
  }
};
menu.onlostpointercapture = menu.onpointercancel = e => {
  if (drag?.id !== e.pointerId) return;
  drag.img?.remove();
  release();
};
menu.onclick = e => {
  const card = e.target.closest('.food');
  if (card && !drag && !ignoreClick) serve(card);
};

function showPanel(title, body, dismissible = true) {
  stop();
  panel.innerHTML = `<section>
    <h2 id="panelTitle">${title}</h2>
    ${dismissible ? '<button class="close" aria-label="关闭">'+icon('close')+'</button>' : ''}
    ${body}
  </section>`;
  panel.oncancel = e => {e.preventDefault(); if (dismissible) dismiss()};
  panel.onclick = e => {
    if (dismissible && (e.target === panel || e.target.closest('.close'))) dismiss();
  };
  if (!panel.open) panel.showModal();
  else panel.querySelector('button')?.focus({preventScroll:true});
  panel.scrollTop = 0;
}
function dismiss() {
  stop();
  panel.close();
  if (score() === 5) {
    if (finished()) celebrate();
    else puzzle();
  }
}

function chooseDay(i) {
  stop();
  panel.close();
  data.day = i;
  if (finished()) data.progress[i] = 0;
  save();
  render(true, true);
}

function dayPicker() {
  showPanel('今天接待谁？', `
    <p>每位客人有 5 份订单，完成后就能赢贴纸。</p>
    <div class="days grid">${days.map((d,i) => `
      <button class="entry ${i === data.day ? 'current' : ''}">
        ${picture('m'+i,d.name)}
        <strong>第 ${i+1} 天 · ${d.title}</strong>
        <small>${data.progress[i] === 6 ? '已完成 · 再玩一次'
          : data.progress[i] === 5 ? '轮到你点餐' : data.progress[i]+' / 5 单'}</small>
      </button>`).join('')}</div>`);
  panel.querySelectorAll('.entry').forEach((el,i)=>el.onclick=()=>chooseDay(i));
}

function settings() {
  const before = data.ears;
  showPanel('餐厅设置', `
    <div class="switches">
      ${[['auto','自动读新订单'],['slow','慢速朗读'],['ears','听力挑战 · 藏起英文']].map(([key,label]) =>
        `<button role="switch" data-key="${key}" aria-checked="${data[key]}">${label}<i></i></button>`
      ).join('')}
    </div>
    <div class="about"><h3>小店长怎么玩？</h3>
      <p>点「听一听」，跟着怪兽读一句。点击食物或把它拖到怪兽身上。没听懂？点「提示」看看中文。</p>
      <p>集满 5 颗星，就换你用英文点餐。去「单词本」听音复习，看看你收集了哪些魔法贴纸！</p>
    </div>
    <button class="action listen" id="done">继续营业</button>`);
  panel.querySelectorAll('[role=switch]').forEach(el => el.onclick = () => {
    const k = el.dataset.key;
    data[k] = !data[k];
    el.setAttribute('aria-checked',String(data[k]));
    save();
    if (k === 'ears') {
      hint = false;
      displayOrder();
    }
  });
  $('done').onclick = () => {
    dismiss();
    if (!before && data.ears) listen();
  };
}

function notebook(tab = 'words') {
  const isWords = tab === 'words';
  const list = Object.keys(words);
  const header = `<div class="tabs">
    <button id="words" aria-pressed="${isWords}">单词 ${data.found.length}/15</button>
    <button id="gifts" aria-pressed="${!isWords}">贴纸 ${data.stickers.length}/6</button>
  </div>`;
  const glossary = `
    <p>点图听发音，亮起的星星代表你喂过的食物。</p>
    <button class="listen action practice" id="review">${icon('sound')}
      ${data.review.length ? '再练练 · '+data.review.length+' 个词' : '听音挑食物'}</button>
    <div class="grid glossary">${list.map(w=>`
      <button class="entry" data-word="${w}">
        ${data.found.includes(w) ? icon('star','star earned') : ''}
        ${picture(w)}<strong lang="en">${w}</strong><small>${words[w]}</small>
      </button>`).join('')}</div>`;
  const stickers = `
    <p>每天完成 5 单再拼好句子，怪兽会送你一张贴纸。</p>
    <div class="grid album">${days.map((d,i) => {
      const got = data.stickers.includes(i);
      return `<button class="entry" data-day="${i}">
        ${got ? picture('gift'+i) : '<span class="locked">?</span>'}
        <strong>${got ? d.gift : '第 '+(i+1)+' 天'}</strong>
        <small>${got ? d.zh : '去挑战'}</small>
      </button>`;
    }).join('')}</div>`;
  showPanel('我的单词本', header + (isWords ? glossary : stickers));
  $('words').onclick = () => notebook();
  $('gifts').onclick = () => notebook('gifts');
  if (isWords) {
    $('review').onclick = () => practice(shuffle(data.review.length ? data.review : list).slice(0,5));
    panel.querySelectorAll('[data-word]').forEach(el=>el.onclick = ()=>play(el.dataset.word,el));
  } else {
    panel.querySelectorAll('[data-day]').forEach(el=>el.onclick = () => {
      const i = Number(el.dataset.day);
      if (data.stickers.includes(i)) showGift(i);
      else chooseDay(i);
    });
  }
}

function practice(queue, i=0) {
  if (i === queue.length) {
    showPanel('听音练习完成！', `
      <p>刚才的 ${i} 个词都听出来了！</p>
      <div class="studied">${queue.map(w=>picture(w,words[w])).join('')}</div>
      <button class="action listen" id="return">回单词本</button>`);
    $('return').onclick = () => notebook();
    return;
  }
  const target = queue[i];
  const options = shuffle([target,...shuffle(Object.keys(words).filter(w=>w!==target)).slice(0,2)]);
  showPanel(`听音挑食物 · ${i+1}/${queue.length}`, `
    <button class="listen action practice" id="replay">${listenLabel('再听一遍')}</button>
    <div class="grid quiz">${options.map(w=>`<button class="entry" data-word="${w}">${picture(w,words[w])}</button>`).join('')}</div>
    <p id="answer" aria-live="polite">听到的是哪种食物？</p>
    <button class="action" id="next">回单词本</button>`);
  $('replay').onclick = () => play(target,$('replay'),()=>{
    $('answer').textContent = '语音暂时无法播放，找一找 '+target+' 吧！';
  });
  $('replay').click();
  $('next').onclick = () => notebook();
  panel.querySelectorAll('.entry').forEach(el=>el.onclick = () => {
    const word = el.dataset.word;
    if (word !== target) {
      $('answer').textContent = '这是 '+word+'（'+words[word]+'），再听听。';
      el.classList.add('miss');
      if (!data.review.includes(target)) data.review.push(target);
      save();
      $('replay').click();
      return;
    }
    if (!panel.querySelector(".miss")) data.review = data.review.filter(w=>w!==word);
    save();
    $('answer').textContent = '答对了！'+word+' · '+words[word];
    el.classList.add('current');
    panel.querySelectorAll('.entry').forEach(button=>button.disabled=true);
    $('next').textContent = i+1 === queue.length ? '完成' : '下一个';
    $('next').classList.add('listen');
    $('next').onclick = () => practice(queue,i+1);
  });
}

// 最后一单互换身份，小店长把完整的点餐句说给怪兽听。
function puzzle() {
  const d = day(), sample = orders[d.recipe];
  const tiles = d.tiles.split('|');
  const shuffled = shuffle(tiles);
  if (shuffled[0] === tiles[0]) shuffled.push(shuffled.shift());
  let n = 0;
  showPanel('换你来点餐！', `
    <p>点词块拼出这句话，再大声读给 ${d.name} 听。</p>
    <h3 class="prompt">${sample.chinese}</h3>
    <div id="slots" lang="en" aria-live="polite"></div>
    <div class="tiles" lang="en">${shuffled.map(t=>'<button>'+t+'</button>').join('')}</div>
    <p id="response" aria-live="polite"></p>
    <div class="row">
      <button class="action" id="switchDay">选关</button>
      <button class="action listen" id="model">${listenLabel('听示范')}</button>
    </div>`,false);
  $('switchDay').onclick = dayPicker;
  $('model').onclick = () => play(sample.audio,$('model'),()=>{
    $('response').textContent = tiles.join(' ');
  });
  panel.querySelectorAll('.tiles button').forEach(el=> el.onclick = () => {
    if (el.textContent !== tiles[n]) {
      $('response').textContent = '试试先放 “' + tiles[n] + '”';
      el.classList.add('shake');
      setTimeout(()=>el.classList.remove('shake'),400);
      return;
    }
    $('response').textContent = '';
    el.disabled = true;
    $('slots').textContent = tiles.slice(0,++n).join(' ');
    if (n !== tiles.length) return;
    data.progress[data.day] = 6;
    if (!data.stickers.includes(data.day)) data.stickers.push(data.day);
    save();
    $('response').textContent = '拼对了！跟着读一遍吧。';
    $('model').click();
    $('switchDay').textContent = '领贴纸';
    $('switchDay').className = 'action hint';
    $('switchDay').onclick = celebrate;
  });
}

function giftMarkup(i) {
  return `<div class="gift">${picture('gift'+i)}<h3>${days[i].gift}</h3><p>${days[i].zh}</p></div>`;
}
function showGift(i) {
  const example = orders[days[i].recipe];
  showPanel(days[i].name+' 的礼物', giftMarkup(i)+`
    <button class="example" id="example">${icon('sound')} ${sentence(example)}</button>
    <p><button class="action" id="return">回贴纸册</button></p>`);
  $('example').onclick = () => play(example.audio);
  $('return').onclick = () => notebook('gifts');
}

function celebrate() {
  const all = data.stickers.length === days.length;
  const next = days.map((_,i)=>(data.day+i+1)%days.length).find(i=>!data.stickers.includes(i));
  showPanel(all ? '魔法贴纸集齐啦！' : day().name+' 送你一张贴纸！', giftMarkup(data.day)+`
    <p>${all ? '六位怪兽都成了你的朋友！' : '已收集 '+data.stickers.length+' / 6 张'}</p>
    <div class="row">
      <button class="action" id="album">贴纸册</button>
      <button class="action listen" id="continue">${all ? '再玩一轮' : '去第 '+(next+1)+' 天'}</button>
    </div>
    <button class="link" id="map">选择关卡</button>`,false);
  $('album').onclick = () => notebook('gifts');
  $('continue').onclick = () => chooseDay(next ?? 0);
  $('map').onclick = dayPicker;
}

for (const [id, open] of [['days',dayPicker], ['bookBtn',()=>notebook()], ['settingsBtn',settings]]) {
  $(id).onclick = () => {if (!busy && !drag) open()};
}
restore();
render();
