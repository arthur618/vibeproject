const words = {
  apple: '苹果', banana: '香蕉', grapes: '葡萄', milk: '牛奶', bread: '面包',
  carrot: '胡萝卜', cheese: '奶酪', egg: '鸡蛋', fish: '鱼', rice: '米饭',
  cake: '蛋糕', cookie: '曲奇饼干', juice: '果汁', pear: '梨', strawberry: '草莓'
};

// 每 5 句是一天，顺序与 audio/01.mp3 到 audio/30.mp3 一致。* 标出关键词。
const orders = [
  ['Can I have an *apple*, please?', '请给我一个苹果，好吗？', 'apple'],
  ['I want a *banana*.', '我想要一根香蕉。', 'banana'],
  ['Some *grapes*, please!', '请给我一些葡萄！', 'grapes'],
  ['Can I have some *milk*?', '能给我一些牛奶吗？', 'milk'],
  ["I'd like some *bread*, please.", '我想要一些面包，谢谢。', 'bread'],

  ['A *carrot*, please!', '请给我一根胡萝卜！', 'carrot'],
  ['Can I have some *cheese*?', '能给我一些奶酪吗？', 'cheese'],
  ["I'd like an *egg*.", '我想要一个鸡蛋。', 'egg'],
  ['I want some *rice*.', '我想要一些米饭。', 'rice'],
  ['Can I have some *fish*, please?', '请给我一些鱼，好吗？', 'fish'],

  ["I'd like a *cookie*.", '我想要一块曲奇饼干。', 'cookie'],
  ['A *pear*, please!', '请给我一个梨！', 'pear'],
  ['Can I have some *juice*?', '能给我一些果汁吗？', 'juice'],
  ['I want a *strawberry*.', '我想要一颗草莓。', 'strawberry'],
  ['Some *cake*, please!', '请给我一些蛋糕！', 'cake'],

  ['I want *bread* and *cheese*.', '我想要面包和奶酪。', 'bread cheese', 'grapes egg milk'],
  ['*Milk* and a *cookie*, please!', '请给我牛奶和一块曲奇饼干！', 'milk cookie', 'pear juice bread'],
  ["I'd like *rice* and *fish*.", '我想要米饭和鱼。', 'rice fish', 'cake egg carrot'],
  ['Can I have an *apple* and a *pear*?', '能给我一个苹果和一个梨吗？', 'apple pear', 'banana carrot grapes'],
  ['An *egg* and a *carrot*, please!', '请给我一个鸡蛋和一根胡萝卜！', 'egg carrot', 'fish rice cookie'],

  ['*Two bananas*, please!', '请给我两根香蕉！', 'banana banana', 'carrot apple pear bread'],
  ["I'd like *two eggs*.", '我想要两个鸡蛋。', 'egg egg', 'milk grapes cheese fish'],
  ['Can I have *three strawberries*?', '能给我三颗草莓吗？', 'strawberry strawberry strawberry', 'pear banana cake apple'],
  ['I want *two cookies*.', '我想要两块曲奇饼干。', 'cookie cookie', 'bread juice strawberry egg'],
  ['*Three apples*, please!', '请给我三个苹果！', 'apple apple apple', 'grapes pear carrot banana'],

  ["I'm *yellow*. Monkeys love me.", '我穿着黄外衣，猴子很爱吃我。', 'banana', 'cheese pear grapes bread'],
  ["I'm *white*. You can *drink* me.", '我是白色的，可以喝哦。', 'milk', 'rice egg juice cheese'],
  ["I'm *orange*. Rabbits love me.", '我是橙色的，兔子爱吃我。', 'carrot', 'grapes juice strawberry pear'],
  ['I can *swim*.', '我会游泳。', 'fish', 'apple rice egg cookie'],
  ["I'm *sweet*. You eat me on your *birthday*.", '我甜甜的，过生日时大家会吃我。', 'cake', 'carrot fish egg cheese']
].map(([english, chinese, meal, extras], i) => ({
  english, chinese, meal: meal.split(' '), extras, audio: String(i + 1).padStart(2, '0')
}));

const days = [
  {name:'Momo', title:'森林早餐', color:'#9950d9', menu:'banana bread apple milk grapes',
    recipe: 0, tiles: 'Can I|have|an apple,|please?', gift:'Apple House', zh:'苹果小屋'},
  {name:'Pip', title:'暖暖午饭', color:'#008889', menu:'rice carrot fish cheese egg',
    recipe: 6, tiles: 'Can I|have|some|cheese?', gift:'Cheese Castle', zh:'奶酪城堡'},
  {name:'Lulu', title:'甜点派对', color:'#dc447d', menu:'cake pear strawberry cookie juice',
    recipe: 13, tiles: 'I|want|a|strawberry.', gift:'Strawberry Balloon', zh:'草莓气球'},
  {name:'Bobo', title:'双拼套餐', color:'#d45225',
    recipe: 15, tiles: 'I|want|bread|and|cheese.', gift:'Banana Boat', zh:'香蕉小船'},
  {name:'Kiwi', title:'数一数', color:'#578913',
    recipe: 23, tiles: 'I|want|two|cookies.', gift:'Cookie Planet', zh:'曲奇星球'},
  {name:'Sky', title:'猜猜我是谁', color:'#237acc',
    recipe: 14, tiles: 'Some|cake,|please!', gift:'Rainbow Cake', zh:'彩虹蛋糕'}
];
