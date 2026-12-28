const key='munch-chef-v1';
let s=start(),note='',translated=new Set();
try{s=JSON.parse(localStorage.getItem(key))||s}catch{}
const el=id=>document.getElementById(id);
const modal=document.querySelector('dialog');
const image=id=>'<img src="art/d'+id+'.webp" alt="">';
const btn=(action,label,i='',cls='')=>`<button class="${cls}" data-a="${action}" data-i="${i}">${label}</button>`;
const plans=['标准营业','闪电外卖','悠闲堂食'];
const names=['Momo','Pip','Lulu','Bobo','Kiwi','Sky'];
function ticket(t,i){
 const n=t.vip?5:t.id%5;
 return `<article>
 <div class="guest"><img src="art/m${n}.webp" alt=""><strong>${names[n]} ${t.vip?'★ 食评家':''}</strong>
 <b class="${t.wait<4?'hot':''}">◷ ${t.wait} 回合</b></div>
 <div class="bar"><div style="width:${100*t.wait/t.max}%"></div></div>
 <p lang="en">${tickets[t.id][0]}</p>
 ${translated.has(t.id)?'<small>'+tickets[t.id][1]+'</small>':''}
 <div class="buttons">${btn('say','朗读',i)}${btn('translate','译文',i)}
 ${btn('serve','上菜 · $'+price(s,t),i,needs(s,t).length?'serve':'serve ready')}</div></article>`;
}
function render(){
 try{localStorage.setItem(key,JSON.stringify(s))}catch{note='当前浏览器不支持保存进度'}
 el('day').textContent='DAY '+s.day+' · '+events[(s.day-1)%7];
 el('cash').textContent='$ '+s.gold+'   ★ '+s.stars;
 el('mission').textContent=plans[s.plan]+' · '+s.turn+' 回合　 /　已送 '+s.served+' 单　 /　准时 '+s.onTime+' 次 · 满 4 次得星';
 el('tables').innerHTML=s.queue.map(ticket).join('');
 el('pass').innerHTML='<strong>出餐台 <small>'+s.tray.length+'/8</small></strong><div class="tray">'+
 (s.tray.map((x,i)=>btn('drop',image(x.id)+'<span>'+(x.left?'◷ '+x.left:'✓')+'</span>',i,x.left?'busy':'done')).join('')||'<span>等待第一道菜</span>')+'</div>'+btn('wait','等 1 回合');
 el('info').textContent=note||'选菜开工 · ◷ 是烹饪回合 · 备齐后点绿色「上菜」';
 el('menu').innerHTML=stock.slice(0,[0,5,9,12][s.day]||16).map(id=>btn('cook',
 image(id)+'<strong>'+dishes[id][0]+'</strong><small>$'+cost(s,id)+'　◷ '+duration(s,id)+'</small>',id,'dish')).join('');
 if(!s.queue.length)report();
}
function show(title,body){
 modal.innerHTML='<div class="dialogtop"><h2>'+title+'</h2>'+(s.queue.length?btn('close','关闭'):!title.includes('结算')&&!title.includes('星级')?btn('close','返回账本'):'')+'</div>'+body;
 if(!modal.open)modal.showModal();
 modal.scrollTop=0;
}
function report(){
 const end=!s.queue.length,net=s.sales-s.cost;
 show(end?(s.onTime>=4?'★ 星级营业日！':'打烊结算'):'今日账本',
 `<p>营业收入　$ ${s.sales}　 食材成本　$ ${s.cost}</p>
 <h3>净利润　$ ${net}</h3>
 <p>准时 ${s.onTime} / 5　·　餐台剩余 ${s.tray.length} 份</p>
 <p>${end?'余额已结算。剩菜不会保留。':'打烊时统一结算，余额最低为零。'}</p>
 ${end&&s.day%7===0?'<h3>第 '+s.day/7+' 周结束 · 累计 '+s.stars+' 星</h3><p>下一周进入随机挑战，菜单全开！</p>':''}
 ${btn('shop','升级厨房')} ${end?btn('plan','筹备第 '+(s.day+1)+' 天','','ready'):''}`);
}
function shop(){
 show('厨房升级 · $'+s.gold,upgrades.map(([name,desc,c],i)=>
 '<div class="item"><div><strong>'+name+'</strong><br>'+desc+'</div>'+
 (s.gear.includes(i)?'✓ 已购':btn('buy','$'+c,i,s.gold<c?'poor':'ready'))+'</div>').join('')+'<p>使用已结算的余额购买。设备对之后的操作生效。</p>');
}
function speak(text){
 if('speechSynthesis' in window){
   speechSynthesis.cancel();
   const u=new SpeechSynthesisUtterance(text);
   u.lang='en-US';u.rate=.84;
   u.onerror=e=>{if(!['interrupted','canceled'].includes(e.error))el('info').textContent='设备缺少英语语音，请用译文或英汉菜单。'};
   speechSynthesis.speak(u);
 }else el('info').textContent='当前浏览器无法朗读，可用译文和英汉菜单。';
}
function book(){
 show('英汉菜单', '<p>点菜名听读。新菜会在前四天逐步解锁。</p><div class="dictionary">'+dishes.map(([en,zh],i)=>btn('word',image(i)+en+'<small>'+zh+'</small>',i)).join('')+'</div>'+
 '<h3>听懂客人的改口</h3><p>instead of　代替<br>replace A with B　把 A 换成 B<br>on the side　作为配菜<br>each　每人一份<br>prefer A to B　比起 B 更喜欢 A<br>twice as many　数量是两倍<br>leave out / skip　不要<br>neither A nor B　两种都不要<br>to share　一起分享<br>portion　一份</p>');
}
function help(){
 show('森林餐厅经营指南',`<p>读完所有订单再决定先做哪道。点菜开工，餐台由所有客人共享。比如 sandwich 加 lemonade，先做三明治，做柠檬水时三明治就完成了。</p>
 <p>开工、上菜、等候各推进一回合。◷ 表示开工后还要等几回合，0 表示马上完成。两个炉头能并行工作。成品打勾，点餐台上的菜可撤掉。</p>
 <p>备齐后点绿色上菜，自动取走这桌的菜。倒计时归零仍能上菜，但失去小费和连单。食评家额外支付 $6。</p>
 <p>每天 5 单，准时 4 单获星。食材先赊账，打烊后用利润升级。第 3 天增加一桌，第 4 天菜单全开，第二周开始随机挑战。</p><a href="classic.html">返回初级练习</a>`);
}
modal.oncancel=e=>{if(!s.queue.length){e.preventDefault();report()}};
document.addEventListener('click',e=>{
 const b=e.target.closest('button');
 if(!b)return;
 const a=b.dataset.a,i=Number(b.dataset.i);
 switch(a){
 case 'close': return s.queue.length?modal.close():report();
 case 'help':return help();
 case 'book':return book();
 case 'report':return report();
 case 'shop':return shop();
 case 'buy':
   if(!s.gear.includes(i)&&s.gold>=upgrades[i][2]){
     s.gold-=upgrades[i][2];s.gear.push(i);render();shop();
   }else b.textContent='余额不足';
   return;
 case 'say':return speak(tickets[s.queue[i].id][0]);
 case 'word':return speak(dishes[i][0]);
 case 'translate':{
   const id=s.queue[i].id;
   if(translated.has(id))translated.delete(id);else translated.add(id);
   break;
 }
 case 'drop':return show('撤掉 '+dishes[s.tray[i].id][0]+'？','<p>撤菜不会退还食材费。</p>'+btn('remove','确认撤菜',i));
 case 'remove':modal.close();note=move(s,'drop',i);break;
 case 'plan':
   return show('明日经营策略',[
     '按原价接单，正常等待时间。',
     '每位客人少等 2 回合，准时多赚 $5。适合快灶和多炉头。',
     '每桌多等 3 回合，售价降低 $3。更容易拿星。'
   ].map((desc,j)=>'<div class="item"><div>'+desc+'</div>'+btn('next',plans[j],j,'ready')+'</div>').join(''));
 case 'next':modal.close();s=start(s.day+1,s.gold,s.gear,s.stars,i);translated.clear();note='';break;
 default:note=move(s,a,i);
 }
 render();
});
render();
