// Each space separates groups with a short pause. Fast bats overtake the front
// line, and shamans catch up with the armoured units that precede them.
export const codes = {
  r: 'shroom', b: 'bat', n: 'snail', s: 'slime', m: 'mage', k: 'king',
  a: 'beetle', f: 'fox', l: 'moth', d: 'dragon'
}
export const campaigns = [
  [
    'rrrr rrrrr',
    'rrrrbb rrrbb bbb',
    'srrsrr bbb srrsr',
    'nnrrr bbbr nnrrrbb',
    'srrsrrs bbbbbb nnrrbb',
    'rrnmr ssrssm bbbbb nnm',
    'nnnmrr sssmbbb nnnmbbbb',
    'rrrrmbb rnnkrrm ssrrbbbb'
  ],
  [
    'rrrbb rrrbbb',
    'srrsr bbb rrsrrbb',
    'nnrrr rrrrbb nnrrr',
    'ssssr bbbb sssrrbbb',
    'nnmrr rrmbbbb nnmrbb',
    'rrsrnms bbbbb nnnrrmss',
    'rrsnrrm nbrbrbs ssssmbbb',
    'nnmnnm rrssbbb nnmrrsbbb',
    'sssnmm bbbbbbb nnmrrssnbbb',
    'rrssmrr nnknrmrr rssmnbbbbb'
  ],
  [
    'srrbb rsrrbb',
    'nrrrbbb nrsrrbb',
    'rrmrr bbbb nrsmrrb',
    'ssrrmss bbbbbb ssrrmss',
    'nnrrmbbb nnnmrr rrsmbbbb',
    'ssssmm rrnnrbb ssrrmssbbb',
    'rrrnrnmbb bbbbbbb nnmrrsbbb',
    'nnnmmnn sssmrrr rrrrmbbbbb',
    'ssmssmss nnnmnbbb rrsrsmbbbbb',
    'nnnmnrrm ssrssmbbb nnnmmrbbbb',
    'sssmnrrmbbb rnnnmrrss rrmmssbbbbbb',
    'nnrrsmbbb rrknnmssrm nnsmmrrbbbbbb'
  ]
]

const missions = [
  ['晨露森林', '在弯道内侧设弩塔，留火雨对付成群红伞菇'],
  ['枫糖溪谷', '连锁闪电能绕过蜗牛的甲壳'],
  ['月影菇林', '在两处回弯分设冰塔，拦住分裂的小青团']
]

// One glyph describes a squad in marching order. A space separates waves.
// The opening and closing ranks matter: a trailing moth catches a slow
// vanguard, and an armoured front rank draws fire away from its healers.
const squads = {
  菇: 'rrrrr', 林: 'rrrrrrr', 蝠: 'bbbbb', 夜: 'rrrbbb', 追: 'rbrbrb',
  翔: 'brrbbr', 辉: 'lrrrrr', 渡: 'rsrrbb', 羽: 'bblbrb',
  团: 'ssrrs', 泡: 'rssss', 露: 'srrbb', 蜗: 'nrrnr', 墙: 'nnrn',
  巫: 'rrmrrr', 药: 'ssmrr', 阵: 'nnmr', 祈: 'rmmrss',
  光: 'rrlrrr', 星: 'bllbb', 风: 'slrsrl', 潮: 'nnlr', 雨: 'ssmlr',
  盾: 'arrar', 甲: 'aanr', 卫: 'namrr', 垒: 'anma', 帆: 'arla',
  影: 'rrffr', 狐: 'frfrf', 忍: 'ffsrr', 镖: 'bfbfb', 歌: 'rflrf',
  破: 'affb', 骑: 'nffnr', 隐: 'fmsrf', 翼: 'abllb', 雷: 'alnaf',
  王: 'rrkrr', 冠: 'nkmr', 龙: 'rdrr', 焰: 'adbb'
}

const chapters = [
  // Sakura · speed auras
  [
    ['花信初至', '荧光蛾会加速同伴，冰冻它就能中断光环',
      '菇光 夜菇 光露菇 林星夜 团光团 巫光林蝠 蜗星菇风 光王露蝠'],
    ['逐风花径', '快慢两队会在途中会合，向交汇处投火雨',
      '露菇 光夜 星菇露 团蝠夜 林巫星 光蜗风蝠 星露星团 蜗王光夜'],
    ['花灯巡游', '巫师紧跟花灯队，别让队伍带伤离开射程',
      '光菇 菇巫 夜光团 露巫露 星蜗巫 团药光夜 林光阵蝠 光祈风药 团冠星巫'],
    ['流樱渡口', '慢吞吞的蜗牛也会顺风提速，沿路布置雷塔',
      '蜗菇 光露 潮夜菇 林蜗星 潮露潮 阵夜风团 光墙光夜 蜗药潮蝠 阵王风星'],
    ['千树雪落', '两列光蛾掩护巨菇王，瞄准中军释放冰风暴',
      '夜光 团露 风巫菇 蜗光星 风药团 露星林潮 阵风夜巫 光祈星药 潮林潮阵 光冠光蝠夜']
  ],
  // Pirate Coast · protected boarding parties
  [
    ['海雾来客', '盾甲虫能挡四击，雷塔和法术可直接穿盾',
      '盾菇 露夜 盾林团 夜盾光 蜗夜盾 盾巫盾蝠 卫团菇光 盾王夜盾'],
    ['黑帆破浪', '盾虫护送光蛾，先用闪电击穿前排',
      '帆菇 追光 盾露蝠 帆夜林 巫盾光 帆林帆蝠 蜗星风盾 盾王帆夜'],
    ['宝箱伏兵', '青团和盾虫混编，炮弹清理分裂的小青团',
      '团盾 夜露 药盾菇 团泡夜 盾光泡 帆露盾林 泡卫巫团 药盾风泡 团王帆蝠'],
    ['铁锚防线', '蜗牛和盾虫接替领队，把雷塔升到三级',
      '蜗盾 露团 卫菇夜 甲露林 蜗帆巫 甲夜卫团 阵星甲露 盾墙帆巫 卫冠盾蝠'],
    ['船长归港', '第六波就有首领，留一发火雨对付后队',
      '夜盾 光蜗 帆巫菇 卫露夜 盾药帆 菇王菇 甲林潮蝠 巫卫夜翼 垒团帆巫 甲冠光卫夜']
  ],
  // Alpine snow · sprinting scouts
  [
    ['雪地脚印', '影忍狐每三秒突进，冰塔减速能阻止冲刺',
      '菇影 露追 影光菇 蜗影团 夜狐巫 药露影蝠 光墙忍夜 影王团狐'],
    ['冰桥飞影', '夜翼蝠会追上忍狐，试试最快优先',
      '夜影 蝠露 镖菇夜 狐露林 影蝠星 林镖巫忍 蝠夜狐蝠 镖王影星'],
    ['山巅回声', '忍狐躲在蜗牛身后，冰塔把两队留在一起',
      '蜗影 露狐 潮夜露 骑林影 团蜗忍 阵狐蜗蝠 林骑影星 药墙狐忍 骑冠菇镖'],
    ['雾凇密道', '巫师替忍狐疗伤，炮火集中覆盖弯道',
      '影团 露巫 隐夜光 药狐团 影隐夜 林巫忍药 泡影巫星 阵隐露忍 隐王风狐'],
    ['雪崩前夜', '盾甲虫在前忍狐在后，雷塔与冰塔交叉布防',
      '盾影 辉露 破林影 团帆夜 盾狐巫 翼忍光团 骑甲星夜 卫狐露破 药盾影隐 破冠忍帆镖']
  ],
  // Bamboo · ambushes behind decoys
  [
    ['竹海风声', '光蛾催动忍狐，向发光的队伍释放冰风暴',
      '菇歌 翔露 影星林 歌团狐 林忍光 歌夜林风 狐光镖露 歌王夜忍'],
    ['纸伞迷阵', '一排红伞菇掩护后队，爆栗炮塔能炸穿伞阵',
      '林菇 林影 菇巫林 影林露 林团隐 林巫林镖 药林歌林 林阵忍影 林王林歌'],
    ['踏叶无痕', '斥候成群突进，给冰塔留一个靠近出口的位置',
      '影露 忍菇 影夜狐 镖林隐 露狐忍 影镖团歌 夜忍狐蝠 狐影光镖 影王狐忍夜'],
    ['青竹药庐', '巫师结伴而行，对准后排打断治疗',
      '巫影 露药 隐团夜 巫盾忍 祈影药 露隐林巫 阵夜雨歌 药卫隐团 祈冠巫狐'],
    ['忍者试炼', '两位巨菇王分波来袭，第五波前准备好弩塔',
      '狐菇 盾歌 夜骑团 忍垒林 影王夜 隐林镖风 光破卫狐 骑歌团翼 祈镖隐破 卫冠歌狐影']
  ],
  // Sky temple · first dragons
  [
    ['云端阶梯', '成群飞兵掠过弯道，优先打掉最快的目标',
      '光追 蝠影 星露夜 林翼蝠 蝠巫歌 星蝠帆影 夜翼团星 翼王星镖'],
    ['浮岛回廊', '两支重甲队交替进攻，沿回廊架设雷塔',
      '蜗光 甲夜 潮露蜗 帆甲歌 阵巫潮 卫露垒夜 光墙甲风 翼阵帆墙 潮冠卫星'],
    ['神殿长明', '治疗与加速光环叠在一起，先冰冻再用火雨',
      '药光 巫夜 林雨团 星祈露 影风巫 阵光林潮 翼隐星药 风卫巫雨 光冠雨祈'],
    ['赤翼初现', '赤焰龙会灼烧附近的塔，分散布塔减少影响',
      '夜团 菇帆 林星蜗 露墙影 光巫翼 泡歌卫夜 药潮林镖 影帆阵风 夜龙团星'],
    ['苍穹之门', '巨菇王试探防线，赤焰龙最后压阵',
      '露盾 歌蜗 团翼巫 潮露隐 盾林阵 菇王夜 镖林垒星 阵翼歌夜 卫风祈甲 影龙光卫镖']
  ],
  // Desert · armoured convoys and staggered bosses
  [
    ['驼铃古道', '重甲商队走得慢，给连锁闪电多留些时间',
      '盾蜗 菇夜 卫林夜 墙光影 蜗甲露 盾阵蜗夜 帆蜗垒蝠 甲巫墙风 盾冠卫夜'],
    ['沙丘蜃影', '忍狐藏在甲虫群里，用雷塔连锁攻击后排',
      '盾狐 露镖 帆夜影 破菇忍 盾歌甲 卫忍盾镖 镖垒狐夜 翼狐甲影 破王忍帆狐'],
    ['绿洲守望', '成群巫师会治疗前排，集中火力逐个击破',
      '巫盾 夜药 祈露影 雨团巫 卫夜隐 阵风药林 垒团祈露 光药卫潮 巫龙雨镖'],
    ['烈日沙暴', '第六波龙息来袭，留冰风暴压住赤焰龙',
      '星蜗 忍林 潮盾夜 歌风狐 阵帆光 夜龙菇 雷影泡翼 镖卫墙夜 甲雨歌隐 翼冠狐潮星'],
    ['双王陵墓', '末波双王并肩，两段弯道都要有持续火力',
      '甲露 夜歌 盾影潮 蜗帆星 雨甲夜 隐露墙蝠 破巫阵忍 翼甲风狐 垒药潮镖 卫王林王星']
  ],
  // Coral Sea · currents push slow enemies into fast waves
  [
    ['珊瑚浅湾', '光蛾带着青团靠岸，先减速再打范围伤害',
      '风菇 光团 泡夜星 露雨林 风盾药 团光翼风 星林泡歌 露潮雨忍 风王泡星'],
    ['蓝鲸长歌', '大群荧光蛾接力加速，冻住先头小队',
      '星光 羽歌 风露星 光潮林 歌夜星 翼露光风 光巫星药 潮歌翼光 星龙歌光'],
    ['暗礁巡夜', '夜翼蝠穿插在盾阵里，耐心等两队交汇',
      '夜甲 盾蝠 镖露卫 翼菇夜 甲蝠帆 帆夜镖林 垒星盾蝠 卫翼破夜 盾王蝠甲镖'],
    ['海底花园', '巫师和光蛾伴生，连锁闪电可以探到后排',
      '雨菇 光巫 风团药 星祈林 露翼隐 药潮风雨 盾巫星祈 隐林雨卫 雨龙光巫歌'],
    ['深渊潮汐', '潮水一浪高过一浪，末波赤焰龙带着光蛾',
      '潮菇 风盾 露星狐 光蜗雨 破林翼 露王光 盾歌风潮 甲翼阵夜 药隐泡星 卫潮镖雨 光焰潮翼星']
  ],
  // Candy · splitting and healing hordes
  [
    ['软糖集市', '青团分裂后挤成一团，让炮塔接手',
      '团林 露风 团药夜 泡盾团 影泡巫 风林泡药 团雨翼露 泡忍药团 团王泡狐'],
    ['焦糖脆壳', '甲壳与软糖交替进攻，雷塔和炮塔成对布置',
      '蜗团 渡盾 甲泡林 团墙夜 盾雨露 卫泡潮团 团甲风卫 垒林泡影 甲冠泡风'],
    ['奶油漩涡', '光蛾会带走分裂后的小青团，留冰塔守出口',
      '光泡 夜渡 露星药 风团光 泡歌夜 药风露星 影雨团翼 风泡歌林 星龙团雨夜'],
    ['薄荷急行', '忍狐夹着青团冲刺，在队伍最密处释放法术',
      '忍露 忍团 露狐风 夜泡忍 团隐星 忍影药泡 破林忍风 歌药团狐 影王忍泡镖'],
    ['糖霜盛宴', '青团为首领挡箭，把一座弩塔设为最强优先',
      '团影 风夜 药盾林 团狐露 雨泡巫 菇王团 泡光卫忍 星林药帆 阵泡风影 隐团雨翼 团焰药泡星']
  ],
  // Gears · mechanical escorts
  [
    ['齿轮咬合', '轮番上阵的两种护甲都挡不住闪电',
      '甲菇 盾潮 蜗帆影 林甲夜 盾卫蜗 甲夜垒林 潮盾阵星 墙光甲翼 盾冠甲卫'],
    ['钟摆突袭', '重甲后紧接快攻，雷塔旁边加一座冰塔',
      '盾镖 狐蜗 翼露骑 甲忍夜 骑镖盾 垒林歌破 影甲蝠潮 破墙忍星 卫龙狐影夜'],
    ['黄铜迷城', '盾甲虫护着巫师，先用法术切掉治疗队',
      '卫露 药盾 阵团影 卫林巫 垒雨星 甲祈露帆 阵影药垒 雨盾阵歌 垒冠翼卫'],
    ['熔炉警报', '中途出现赤焰龙，准备好弓弩和冰风暴',
      '翼团 甲追 露帆忍 潮卫星 破墙光 菇焰夜 盾影阵药 垒歌风翼 蜗雨甲镖 卫焰盾狐光'],
    ['钢铁洪流', '首领前后都有护卫，连锁闪电开路，弩塔狙击',
      '甲影 追盾 垒露团 盾墙星 卫光甲 蜗王菇 翼骑阵夜 帆破卫风 甲巫垒影 雷阵药翼 盾冠夜龙帆']
  ],
  // Volcano · dragon gauntlet
  [
    ['火山前哨', '忍狐穿过龙息区，别让冰塔都挤在一起',
      '狐夜 影帆 镖林团 骑光夜 歌卫影 盾忍光蝠 雷隐林狐 甲夜歌翼 忍龙镖破影'],
    ['岩浆回流', '巫师治疗首领，火雨留给最密集的一队',
      '卫菇 雨露 影祈夜 药翼星 隐阵团 菇王追 盾巫风甲 祈蜗雨隐 垒药忍光 卫龙雨歌巫'],
    ['黑曜城门', '坚甲前锋带来两次龙袭，沿路布置弩塔',
      '甲翔 盾风 蜗破光 垒林影 林龙菇 帆药甲星 卫忍翼林 阵雷团镖 甲光墙雨 垒焰潮盾夜'],
    ['双龙逐日', '末波两条赤焰龙前后扑来，准备满级弩塔',
      '翼菇 隐盾 夜狐潮 破团星 药甲风 光王夜 影雨盾蝠 卫林镖垒 潮忍巫歌 雷歌泡翼 夜龙菇龙星'],
    ['熔心决战', '巨菇王与赤焰龙共同出战，弩塔集中打首领',
      '盾夜 影光 甲露药 帆星忍 林王菇 破巫潮影 盾歌雨翼 团焰夜 雷阵狐林 垒忍风卫 祈翼镖甲 潮冠林焰歌']
  ]
]

for (const chapter of chapters) {
  for (const [title, desc, plan] of chapter) {
    missions.push([title, desc])
    campaigns.push(plan.split(' ').map(wave => [...wave].map(id => {
      if (!squads[id]) throw new Error(title + ' 出现未知小队 ' + id)
      return squads[id]
    }).join(' ')))
  }
}

export function mission(stage) {
  const [title, desc] = missions[stage]
  return { title, desc, waves: campaigns[stage].length }
}
