// 菜名、中文、进价、基础烹饪回合
const dishes = [
 ['Sandwich','三明治',3,1],['Ramen','拉面',5,3],['Pizza','披萨',4,3],['Salad','蔬菜沙拉',2,0],
 ['Pancakes','松饼',4,2],['Smoothie','水果冰沙',3,1],['Soup','南瓜汤',3,2],['Omelette','煎蛋卷',4,2],
 ['Sushi','寿司',5,1],['Burger','汉堡',5,3],['Spaghetti','意大利面',5,3],['Sundae','冰淇淋圣代',4,1],
 ['Salmon','三文鱼',7,4],['Chicken','烤鸡腿',6,4],['Mushrooms','蘑菇',3,2],['Lemonade','柠檬水',2,0]
];
// 英文原话、中文提示和实际出品。最后一单由美食评论家下单。
const tickets=[
 ["A sandwich and a glass of lemonade, please.","一份三明治和一杯柠檬水。",0,15],
 ["I'm in a hurry! Just a slice of pizza, no salad.","我赶时间！只要一片披萨，不要沙拉。",2],
 ["Could I get a bowl of ramen with a side salad?","一碗拉面，配一份沙拉。",1,3],
 ["Two glasses of lemonade to share, please.","我们一起喝，来两杯柠檬水。",15,15],
 ["I'll have a sandwich instead of pizza. Add a salad.","三明治替代披萨，再加沙拉。",0,3],
 ["I'd like an omelette with a fruit smoothie.","我要煎蛋卷配水果冰沙。",7,5],
 ["Pancakes for me and a sandwich for my sister.","我吃松饼，妹妹吃三明治。",4,0],
 ["Something warm in a bowl, but no noodles. Pumpkin would be great.","来碗热的，不要面条。南瓜就很好。",6],
 ["We're twins. An omelette each, please!","我们是双胞胎，每人一份煎蛋卷。",7,7],
 ["A smoothie, please. I changed my mind about the pancakes.","来杯冰沙，松饼我改主意不要了。",5],
 ["A burger with soup instead of salad.","汉堡配汤，用汤替代沙拉。",9,6],
 ["I prefer spaghetti to ramen. A lemonade too!","比起拉面我更喜欢意面，再来柠檬水。",10,15],
 ["One sundae for dessert after my pizza.","披萨一份，餐后来一杯圣代。",2,11],
 ["I'd like two kinds of noodles. One Italian and one Japanese.","两种面各一份，意式和日式。",10,1],
 ["A sandwich for each of us and one smoothie to share. There are two of us.","两人各一个三明治，共享一杯冰沙。",0,0,5],
 ["Grilled salmon with mushrooms on the side.","烤三文鱼配蘑菇。",12,14],
 ["Could you replace the chicken with sushi? Keep the soup.","把鸡肉换成寿司，汤保留。",8,6],
 ["Roast chicken, please. Neither soup nor salad.","只要烤鸡，汤和沙拉都不要。",13],
 ["We're sharing one pizza but we each need a lemonade. Just the two of us.","两个人分一份披萨，柠檬水每人一杯。",2,15,15],
 ["I want a cold drink made from lemons, not a smoothie. And a burger.","要用柠檬做的冷饮，不要冰沙，另加汉堡。",15,9],
 ["A bowl of pumpkin soup and twice as many salads.","一碗南瓜汤，沙拉数量是汤的两倍。",6,3,3],
 ["I'd rather have sushi than salmon. Add mushrooms.","比起三文鱼更想吃寿司，加蘑菇。",8,14],
 ["Two portions of spaghetti, but only one dessert. Make it a sundae.","两份意面，只要一份甜品，选圣代。",10,10,11],
 ["I need breakfast for two. One wants pancakes, the other wants an omelette.","两份早餐，一份松饼，一份煎蛋卷。",4,7],
 ["A burger and a lemonade. Actually, make that two burgers.","汉堡和柠檬水。汉堡改成两个。",9,9,15],
 ["Skip the chicken. I'd like salmon, salad and a smoothie.","不要鸡肉，来三文鱼、沙拉和冰沙。",12,3,5],
 ["I'll have the same drink twice. It's sour, yellow and made with lemons.","同一种饮品两杯，酸酸的黄色柠檬饮品。",15,15],
 ["One more bowl of ramen than bowls of soup. Just one soup.","一碗汤，拉面比汤多一碗。",6,1,1],
 ["We'd like roast chicken with mushrooms and a frozen dessert.","烤鸡配蘑菇，再加冰冻甜品。",13,14,11],
 ["A Japanese rice dish, an Italian pasta dish and a glass of lemonade.","日式米饭料理、意式面食和柠檬水各一。",8,10,15],
 ["A double order of pancakes with a single smoothie.","两份松饼配一杯冰沙。",4,4,5],
 ["We're a party of three. Two of us want burgers. The last one prefers pizza.","三人用餐，两人要汉堡，剩下一人喜欢披萨。",9,9,2],
 ["Salmon and chicken, plus a side of mushrooms instead of salad.","三文鱼和烤鸡，配菜用蘑菇替代沙拉。",12,13,14],
 ["I'll take an omelette and a sandwich. Leave out the soup and include a sundae.","煎蛋卷和三明治，不要汤，加圣代。",7,0,11],
 ["One pizza to share, a lemonade for me and a smoothie for my guest.","共享一份披萨，我喝柠檬水，客人喝冰沙。",2,15,5]
];
const events=['开张日','早午餐','午市高峰','海鲜节','双人套餐','夜市','星级评选'];
const stock=[0,1,2,3,15,4,5,6,7,9,10,11,8,12,13,14];
const upgrades=[
 ['加装炉头','同时烹饪 3 道菜',32],
 ['高速灶台','所有热菜少等 1 回合',64],
 ['驻唱乐队','新顾客多等 3 回合',46],
 ['农场直供','每份食材成本降低 1',78],
 ['招牌餐具','每份准时订单多收 3 金币',95]
];
function start(day=1,gold=12,gear=[],stars=0,plan=0){
 const week=(day-1)%7;
 const ids=Array.from({length:5},(_,i)=>week*5+i);
 if(day>7) for(let i=4;i>=0;i--){
   const pool=tickets.map((_,k)=>k).filter(k=>k>=10&&!ids.includes(k));
   ids[i]=pool[Math.floor(Math.random()*pool.length)];
 }
 const state={day,plan,gold,gear,stars,ids,turn:0,queue:[],tray:[],served:0,sales:0,cost:0,onTime:0,combo:0};
 seat(state);
 return state;
}
function seat(s){
 while(s.ids.length && s.queue.length<(s.day<3?2:3)){
   const id=s.ids.shift();
   const fast=id===1||s.day%7===3;
   const wait=(fast?6:10)+(s.plan===1?-2:s.plan===2?3:0)+(s.gear.includes(2)?3:0)+(tickets[id].length===5?2:0);
   s.queue.push({id,wait,max:wait,vip:!s.ids.length});
 }
}
function needs(s,t){
 const ready=s.tray.filter(x=>!x.left).map(x=>x.id);
 return tickets[t.id].slice(2).filter(id=>{
   const i=ready.indexOf(id);
   if(i<0)return true;
   ready.splice(i,1);return false;
 });
}
const cost=(s,id)=>dishes[id][2]-Number(s.gear.includes(3));
const duration=(s,id)=>Math.max(0,dishes[id][3]-Number(s.gear.includes(1)&&dishes[id][3]>=2));
function price(s,t){
 const base=tickets[t.id].slice(2).reduce((sum,id)=>sum+dishes[id][2]+4,0);
 return base+(s.plan===2?-3:0)+(t.vip?6:0)+(t.wait?4+(s.plan===1?5:0)+Math.min(3,s.combo)+(s.gear.includes(4)?3:0):0);
}
function tick(s){
 s.turn++;
 s.tray.forEach(x=>x.left=Math.max(0,x.left-1));
 s.queue.forEach(t=>t.wait=Math.max(0,t.wait-1));
}
function move(s,action,i){
 if(!s.queue.length)return '';
 let msg='';
 if(action==='cook'){
   const left=duration(s,i);
   if(s.tray.length>=8)return '餐台已满，先上菜或撤掉多余的菜。';
   if(left && s.tray.filter(x=>x.left).length>=2+Number(s.gear.includes(0)))return '炉头已满！可以做冷菜、上菜或等一回合。';
   s.cost+=cost(s,i);
   tick(s);
   s.tray.push({id:i,left});
   msg=dishes[i][0]+(left?' · 还需 '+left+' 回合':' · 已就绪');
 }else if(action==='serve'){
   const t=s.queue[i], missing=needs(s,t);
   if(missing.length)return '还缺 '+missing.length+' 份成品。检查数量、否定词和烹饪时间。';
   const income=price(s,t);
   for(const id of tickets[t.id].slice(2))s.tray.splice(s.tray.findIndex(x=>x.id===id&&!x.left),1);
   s.sales+=income;
   s.queue.splice(i,1);
   s.served++;
   s.combo=t.wait?s.combo+1:0;
   if(t.wait)s.onTime++;
   msg='+'+income+' 金币 · '+(s.combo?'准时连单 × '+s.combo:'已送达，超时没有小费');
   tick(s);seat(s);
   if(s.served===5){
     s.gold=Math.max(0,s.gold+s.sales-s.cost);
     s.stars+=Number(s.onTime>=4);
   }
 }else if(action==='wait'){
   tick(s);msg='时间推进 1 回合';
 }else if(action==='drop'){
   s.tray.splice(i,1);msg='已撤菜，食材费不退。';
 }
 return msg;
}
