export const profiles = {
  sun: {
    radius: 695700,
    air: '氢和氦为主 · 高温等离子体',
    summary:
      '太阳没有固体表面。我们看到的圆盘是光球，外侧是稀薄的色球和日冕。这里从日冕内约十万千米高处出发，穿过光球后追溯能量的来源。内部为科学模型的艺术演绎。',
    layers: [
      {
        name: '日冕',
        material: '高度电离的氢与氦',
        description:
          '磁场牵引着稀薄的等离子体，形成明亮的冕环。这里的温度可达上百万度，最外侧逐渐过渡到太阳风。',
        color: '#ff8850',
        start: -0.14,
        confidence: '观测',
      },
      {
        name: '色球层',
        material: '氢、氦与电离气体',
        description: '在日全食时，光球边缘能露出一圈玫红色的薄弧。氢原子的特征谱线让这层气体显出红色。',
        color: '#ff4062',
        start: -0.003,
        confidence: '观测',
      },
      {
        name: '光球层',
        material: '部分电离的氢和氦',
        description: '可见光主要从这里逸出。明亮的米粒组织来自热气体上涌，黑子则是强磁场抑制对流的低温区。',
        color: '#ffd583',
        start: 0,
        confidence: '观测',
      },
      {
        name: '对流区',
        material: '翻涌的等离子体',
        description: '温度较高的物质上升，冷却后下沉，用循环流动把能量运向光球。',
        color: '#ea6322',
        start: 0.00072,
        confidence: '推断',
      },
      {
        name: '辐射区',
        material: '致密的电离气体',
        description: '能量主要通过辐射向外传递。光子不断被吸收、发射和散射，行进路径极其曲折。',
        color: '#ba90ff',
        start: 0.286,
        confidence: '推断',
      },
      {
        name: '核心聚变区',
        material: '氢核、氦核与自由电子',
        description: '中心温度约一千五百万摄氏度。质子经一系列核反应形成氦，释放能量和中微子。',
        color: '#fff3ab',
        start: 0.75,
        confidence: '推断',
      },
    ],
  },
  mercury: {
    radius: 2439.7,
    air: '极稀薄外逸层 · 氧、钠、氢、氦和钾',
    summary:
      '水星表面有大量撞击坑，极区永久阴影中保存着水冰。它的金属核心约占半径的 85%，使它成为相对于自身大小核心特别大的行星。',
    layers: [
      {
        name: '岩质表壳',
        material: '硅酸盐岩与风化碎屑',
        description: '密布撞击坑的地表覆盖着被撞击磨碎的岩屑。极区永久阴影里的水冰与低纬度白天的高温并存。',
        color: '#9b9389',
        start: 0,
        confidence: '观测',
      },
      {
        name: '硅酸盐地壳',
        material: '富镁、贫铁的硅酸盐',
        description: '信使号测得岩质表面的元素组成。由重力和地形推算的地壳厚度在不同地带变化，约为数十千米。',
        color: '#7d6d60',
        start: 0.002,
        confidence: '推断',
      },
      {
        name: '岩石地幔',
        material: '高密度硅酸盐矿物',
        description:
          '金属核心包裹在相对薄的岩质地幔内。地幔的矿物比例和厚度受整体密度、转动与重力场测量限制。',
        color: '#ad6948',
        start: 0.015,
        confidence: '推断',
      },
      {
        name: '液态外核',
        material: '液态铁合金',
        description: '水星的自转摆动支持至少一部分金属核为液体。导电流体的运动可维持行星现今微弱的全局磁场。',
        color: '#d88c47',
        start: 0.17,
        confidence: '推断',
      },
      {
        name: '可能的固态内核',
        material: '固态铁合金',
        description:
          '引力和自转数据可用较大的固态内核解释，但兼容的成分与尺寸仍有多种，剖面的边界代表其中一类模型。',
        color: '#f2c278',
        start: 0.54,
        confidence: '推断',
      },
    ],
  },
  venus: {
    radius: 6051.8,
    air: '二氧化碳约 96.5% · 氮气约 3.5% · 硫酸云',
    summary:
      '金星的厚重大气把表面加热到约 465°C，地表压力约为地球海平面的 92 倍。雷达测绘揭示了广阔的火山平原。',
    layers: [
      {
        name: '火山岩地表',
        material: '玄武岩与岩质高地',
        description:
          '着陆器的成分测量和轨道雷达都支持金星具有岩石地表。广阔平原由熔岩铺成，局部山地地形复杂。',
        color: '#be9065',
        start: 0,
        confidence: '观测',
      },
      {
        name: '硅酸盐地壳',
        material: '玄武质和硅酸盐岩',
        description:
          '地壳厚度随地形变化，现有重力数据只约束其大尺度结构。部分高地可能保存了与火山平原不同的岩石。',
        color: '#a76a51',
        start: 0.0005,
        confidence: '推断',
      },
      {
        name: '岩石地幔',
        material: '热的硅酸盐岩石',
        description:
          '金星的密度和大小支持厚实的岩石地幔。缓慢对流可把内部热量传向地表，并为火山活动提供熔融岩浆。',
        color: '#c46746',
        start: 0.007,
        confidence: '推断',
      },
      {
        name: '富铁中心核',
        material: '铁镍合金',
        description:
          '金星的转动与引力数据支持富铁核心。其液态比例、内核是否形成以及核心半径仍有较大不确定性。',
        color: '#edaa64',
        start: 0.5,
        confidence: '推断',
      },
    ],
  },
  earth: {
    radius: 6371,
    air: '氮气约 78% · 氧气约 21% · 氩气约 0.93%（干空气）',
    summary:
      '地球约七成表面由海洋覆盖。地震波穿过内部时的反射、折射与速度变化，让我们可以测定地幔和地核的边界。',
    layers: [
      {
        name: '地壳',
        material: '大陆硅酸盐岩与海洋玄武岩',
        description: '大陆地壳通常厚约三四十千米，洋底地壳则常只有数千米。地壳与一部分上地幔共同构成板块。',
        color: '#8d9b72',
        start: 0,
        confidence: '观测',
      },
      {
        name: '上地幔',
        material: '富镁铁硅酸盐岩石',
        description: '上地幔主要由岩石组成。在地质时间尺度上，固体岩石能够缓慢流动，局部减压熔融会产生岩浆。',
        color: '#ab6b48',
        start: 0.005,
        confidence: '观测',
      },
      {
        name: '地幔过渡带',
        material: '高压橄榄石变体',
        description:
          '大约在 410 至 660 千米深处，压力使重要矿物改变晶体结构，在地震波记录上留下可识别的速度变化。',
        color: '#c46d49',
        start: 0.064,
        confidence: '观测',
      },
      {
        name: '下地幔',
        material: '高压硅酸盐和氧化物',
        description:
          '下地幔在约 660 千米深处开始，延伸到约 2890 千米。矿物以高压晶体为主，整体仍以固态岩石存在。',
        color: '#db864a',
        start: 0.104,
        confidence: '观测',
      },
      {
        name: '液态外核',
        material: '液态铁镍与轻元素',
        description:
          '剪切波不能穿过这层液态金属，压缩波经过时则显著折射。导电的液体在这里流动，产生地球磁场。',
        color: '#eab350',
        start: 0.454,
        confidence: '观测',
      },
      {
        name: '固态内核',
        material: '固态铁镍合金',
        description:
          '约 5150 千米深处出现固液边界。尽管温度很高，巨大的压力仍使铁合金以固体形式存在，形成中央内核。',
        color: '#f2d978',
        start: 0.808,
        confidence: '观测',
      },
    ],
  },
  moon: {
    radius: 1737.4,
    air: '极稀薄外逸层 · 氦、氖和氩等',
    summary:
      '月球明亮的高地富含斜长岩，暗色的月海由古老熔岩形成。阿波罗留置的地震仪记录了月震，为重建月球内部提供了证据。',
    layers: [
      {
        name: '月壤与地壳',
        material: '斜长岩、玄武岩和碎屑',
        description:
          '撞击不断制造细碎月壤。高地以浅色斜长岩为主，暗色月海则是玄武质熔岩填充古老盆地后留下的平原。',
        color: '#b9b2ac',
        start: 0,
        confidence: '观测',
      },
      {
        name: '硅酸盐地幔',
        material: '橄榄石与辉石等硅酸盐',
        description:
          '古老的月球岩浆海冷却时，较致密的矿物沉降并组成地幔。后期局部熔融为地表月海提供了玄武质岩浆。',
        color: '#85776b',
        start: 0.025,
        confidence: '推断',
      },
      {
        name: '底部低速带',
        material: '部分熔融的硅酸盐岩',
        description:
          '部分月震与激光测距模型容许核心之外有一圈部分熔融岩石。它的厚度及熔融比例仍难从观测中分离。',
        color: '#aa6d55',
        start: 0.73,
        confidence: '推断',
      },
      {
        name: '液态外核',
        material: '富铁液态合金',
        description:
          '重新分析阿波罗地震记录后得到的模型支持小型液态外核。铁中可能混有硫等元素，从而降低熔点。',
        color: '#ce8a58',
        start: 0.81,
        confidence: '推断',
      },
      {
        name: '固态内核',
        material: '固态富铁合金',
        description:
          '部分月震与潮汐数据可由小型固态内核解释。在这些模型中，内核半径约为两百多千米，大小仍有误差。',
        color: '#e7b679',
        start: 0.86,
        confidence: '推断',
      },
    ],
  },
  mars: {
    radius: 3389.5,
    air: '二氧化碳约 95% · 氮气和氩气 · 大气稀薄',
    summary:
      '氧化铁粉尘让火星呈红色。洞察号记录到来自撞击和火星震的波形，帮助研究者估算火星的地壳、地幔和金属核大小。',
    layers: [
      {
        name: '尘土与火山地壳',
        material: '玄武岩、氧化铁与冰',
        description:
          '探测器和着陆器发现了广泛分布的玄武质岩石与红色氧化铁粉尘。部分中高纬地带的地下保存着水冰。',
        color: '#c36e46',
        start: 0,
        confidence: '观测',
      },
      {
        name: '岩质浅部地幔',
        material: '富镁、含铁的硅酸盐',
        description:
          '地壳下方的岩质地幔曾提供大规模火山活动所需的岩浆。着陆点的地震资料显示地壳厚度可达数十千米。',
        color: '#a65d48',
        start: 0.014,
        confidence: '推断',
      },
      {
        name: '深部地幔',
        material: '高压硅酸盐矿物',
        description:
          '深部地幔的压力让硅酸盐矿物逐渐转为更致密的结构。分界位置随内部温度和某些矿物的比例而变。',
        color: '#b66d50',
        start: 0.28,
        confidence: '推断',
      },
      {
        name: '底部熔融层候选',
        material: '富铁熔融硅酸盐',
        description:
          '洞察号的部分地震波可由约百千米厚的熔融硅酸盐层解释。若模型成立，金属核的边界将位于更深处。',
        color: '#d78551',
        start: 0.47,
        confidence: '推断',
      },
      {
        name: '富铁金属核',
        material: '铁合金与硫等轻元素',
        description: '地震波支持核心有广阔的液态区。考虑上方熔融层后，有研究估计金属核半径约为 1650 千米。',
        color: '#e9ae61',
        start: 0.51,
        confidence: '推断',
      },
    ],
  },
  phobos: {
    radius: 11.27,
    air: '没有可维持的大气层',
    summary:
      '火卫一形状不规则，斯蒂克尼撞击坑宽约 9 千米。它的平均密度较低，起源可由多种模型解释，包括捕获或撞击碎片再聚集。',
    layers: [
      {
        name: '碎屑表面',
        material: '暗色尘埃与碎石',
        description:
          '近距离影像拍到起伏的沟槽、陡峭坑壁和细碎表土。斯蒂克尼撞击坑的尺度约等于这颗卫星最短轴的一半。',
        color: '#989086',
        start: 0,
        confidence: '观测',
      },
      {
        name: '受撞击破碎层',
        material: '松散碎石与细颗粒',
        description:
          '持续撞击可能使浅部岩块反复破裂和重排。微弱重力允许被抛起的部分碎屑在卫星表面缓慢再沉积。',
        color: '#807268',
        start: 0.045,
        confidence: '推断',
      },
      {
        name: '多孔岩块区',
        material: '岩石碎块与孔隙',
        description:
          '整体密度低于致密硅酸盐岩，支持内部包含显著孔隙或轻质物质。孔隙和岩块在深部怎样分布仍未知。',
        color: '#6f6359',
        start: 0.22,
        confidence: '推断',
      },
      {
        name: '中心聚集区',
        material: '可能相互嵌合的碎岩',
        description:
          '碎石堆模型允许中心的岩块比表层更紧密。火卫一尚无地震剖面，这一区域主要用于展示可能的内部结构。',
        color: '#8e7561',
        start: 0.62,
        confidence: '假说',
      },
    ],
  },
  ceres: {
    radius: 469.7,
    air: '无稳定大气 · 曾探测到短暂水汽',
    summary:
      '谷神星是主小行星带中的矮行星。黎明号发现奥卡托陨石坑内的亮斑富含盐，提示地下卤水曾通过裂隙到达表面。',
    layers: [
      {
        name: '含盐风化层',
        material: '黏土、碳酸盐与碎屑',
        description:
          '黎明号光谱测得广泛的含水矿物和含铵黏土。奥卡托陨石坑的亮斑有丰富的碳酸钠，记录了盐水沉积。',
        color: '#a8a4a0',
        start: 0,
        confidence: '观测',
      },
      {
        name: '冰盐外壳',
        material: '水冰、盐与含水岩石',
        description:
          '坑壁地貌与重力场支持低密度外壳。外壳可能由水冰、盐和岩石混合而成，其含冰量随着位置变化。',
        color: '#84959e',
        start: 0.008,
        confidence: '推断',
      },
      {
        name: '深部卤水候选区',
        material: '富盐液体与多孔碎岩',
        description:
          '奥卡托一带的重力异常可由约 40 千米深的卤水储区解释。剖面中的色带表示这种成分可能出现的深度。',
        color: '#589eae',
        start: 0.085,
        confidence: '推断',
      },
      {
        name: '富岩内部',
        material: '含水硅酸盐及岩石',
        description:
          '平均密度和引力资料支持内部以岩质物质为主。岩石孔隙仍可能包含富盐液体，这些区域的规模尚无定论。',
        color: '#74675d',
        start: 0.15,
        confidence: '推断',
      },
    ],
  },
  jupiter: {
    radius: 69911,
    air: '以氢和氦为主 · 含甲烷、氨和水汽',
    summary:
      '木星是太阳系体积最大的行星，云顶可见的大红斑是一座长期存在的风暴。向内飞行时，大气会逐渐成为更致密的流体。',
    layers: [
      {
        name: '上层大气与云带',
        material: '氢、氦与氨冰晶',
        description: '氨冰云和上层薄雾构成肉眼可见的云带。自转与成列的急流让明暗相间的区域沿纬度分布。',
        color: '#d8bd9f',
        start: 0,
        confidence: '观测',
      },
      {
        name: '深云与风暴区',
        material: '氢氦、铵盐云与水云',
        description:
          '云层以下的水和氨参与深对流，雷暴可从这里汲取能量。微波和重力观测分别追踪云下成分与更深的急流。',
        color: '#b27856',
        start: 0.001,
        confidence: '推断',
      },
      {
        name: '受压分子氢',
        material: '高密度氢氦流体',
        description:
          '随着压力和温度升高，氢氦混合物逐渐成为稠密流体，以分子氢为主。气体与深层流体之间没有可着陆的边界。',
        color: '#a36b5e',
        start: 0.045,
        confidence: '推断',
      },
      {
        name: '金属氢深层',
        material: '导电金属氢与氦',
        description:
          '强压下氢的电子可以自由移动，原本的分子流体呈现金属导电性。导电流体与快速自转共同维持强磁场。',
        color: '#718aa1',
        start: 0.15,
        confidence: '推断',
      },
      {
        name: '弥散核心',
        material: '氢氦中富集的重元素',
        description:
          '朱诺号的重力测量支持一些重元素在宽广中心区域逐渐增多。核心与外侧金属氢的分界可能十分模糊。',
        color: '#ad7c8b',
        start: 0.5,
        confidence: '推断',
      },
    ],
  },
  europa: {
    radius: 1560.8,
    air: '极稀薄的分子氧外逸层',
    summary:
      '木卫二表面的红褐色条带穿过明亮冰原。伽利略号测得的感应磁场提供了重要证据，表明水冰外壳下可能有连通的盐水海洋。',
    layers: [
      {
        name: '裂纹冰壳',
        material: '水冰、盐与表面污染物',
        description:
          '影像显示交错冰脊和被打散的冰块。冰壳厚度仍有争议，常见模型给出十几到数十千米，可随位置变化。',
        color: '#d2d9db',
        start: 0,
        confidence: '观测',
      },
      {
        name: '冰下盐水海洋',
        material: '液态水和溶解盐分',
        description:
          '随木星磁场变化的感应信号与导电的全球盐水层相符。海水深度常估计为数十至上百千米，尚待近距离测定。',
        color: '#4b96bd',
        start: 0.014,
        confidence: '推断',
      },
      {
        name: '岩石海床与地幔',
        material: '硅酸盐岩石',
        description:
          '密度模型把海洋下方的主体解释为岩石。水与岩石相接触可能产生化学能，海床是否存在热液活动仍待验证。',
        color: '#8d756b',
        start: 0.082,
        confidence: '推断',
      },
      {
        name: '金属中心核',
        material: '可能含硫的铁合金',
        description:
          '由引力约束的一些分层模型包含富铁核心。核心的半径及形成过程取决于木卫二早期受热与分异历史。',
        color: '#b48768',
        start: 0.62,
        confidence: '推断',
      },
    ],
  },
  io: {
    radius: 1821.6,
    air: '极稀薄 · 以二氧化硫为主',
    summary:
      '木卫一是已知火山最活跃的天体。木星的潮汐不断使它变形，产生热量并维持熔岩湖、喷发羽流和广阔的熔岩原。',
    layers: [
      {
        name: '活动火山地表',
        material: '硅酸盐熔岩、硫与二氧化硫霜',
        description:
          '探测器拍到了高温熔岩和喷出数百千米的物质。各种含硫沉积物为火山周围的地面带来鲜黄和深红色。',
        color: '#e1bd5c',
        start: 0,
        confidence: '观测',
      },
      {
        name: '火山地壳',
        material: '堆积的硅酸盐岩与熔岩',
        description:
          '喷出的熔岩冷却后堆积在表面，并将较老的岩石逐步埋入。地壳内的裂隙让岩浆能够输送到火山口。',
        color: '#b86b42',
        start: 0.003,
        confidence: '推断',
      },
      {
        name: '局部熔融地幔',
        material: '热硅酸盐岩和局部岩浆',
        description:
          '朱诺号的潮汐测量支持较坚固的浅部内部。火山活动可由局部岩浆储库供给，剖面将岩浆区示意在地幔内。',
        color: '#c8784d',
        start: 0.034,
        confidence: '推断',
      },
      {
        name: '富铁中心核',
        material: '铁与硫化铁',
        description:
          '引力和整体密度可用岩石下方的金属核心解释。硫在合金中所占比例不同，对核心半径的估计也会改变。',
        color: '#d29c54',
        start: 0.54,
        confidence: '推断',
      },
    ],
  },
  saturn: {
    radius: 58232,
    air: '以氢和氦为主 · 含甲烷与氨',
    summary:
      '土星环主要由大量水冰颗粒构成。卡西尼号观测到的环波可以像地震仪一样，提供土星内部振荡和核心的线索。',
    layers: [
      {
        name: '上层云与薄雾',
        material: '氢、氦与氨冰晶',
        description:
          '上方氨冰云和高空薄雾让土星外观看起来比木星柔和。北极六边形是围绕极点的急流所形成的形状。',
        color: '#ded1a6',
        start: 0,
        confidence: '观测',
      },
      {
        name: '深云与风暴区',
        material: '水云、铵盐云与氢氦',
        description:
          '更暖的深处可形成含水和铵盐的云。土星有时出现横跨行星的大型风暴，其上升气流能够把深层物质带高。',
        color: '#bba574',
        start: 0.002,
        confidence: '推断',
      },
      {
        name: '受压分子氢',
        material: '氢氦高密度流体',
        description:
          '向内的压力上升使氢氦混合物流体越变越密。这个连续的过渡区承接外侧风暴层和更深的高压导电层。',
        color: '#af8568',
        start: 0.075,
        confidence: '推断',
      },
      {
        name: '金属氢与氦雨区',
        material: '导电氢和富氦液滴',
        description:
          '高压氢逐渐具有金属导电性。模型认为氦可能从氢中分离成液滴并向下沉积，这会释放部分土星的内热。',
        color: '#93839b',
        start: 0.25,
        confidence: '推断',
      },
      {
        name: '富重元素核心',
        material: '岩石和冰成分混入氢氦',
        description:
          '环波振动与宽广的弥散核心模型相符。重元素比例向中心增大，这种渐变区在部分模型中占土星半径大半。',
        color: '#c19280',
        start: 0.41,
        confidence: '推断',
      },
    ],
  },
  titan: {
    radius: 2574.7,
    air: '以氮气为主 · 含甲烷 · 地表约 1.5 巴',
    summary:
      '土卫六有浓厚的氮气大气，甲烷可以降雨并流入湖海。惠更斯号曾穿过橙色雾层，在水冰与有机物组成的地面着陆。',
    layers: [
      {
        name: '有机物覆盖层',
        material: '有机砂、水冰与液态烃',
        description:
          '大气形成的有机颗粒落到地面，形成赤道沙丘。极区湖海中的液体主要是甲烷和乙烷，岸边可见河谷。',
        color: '#c99857',
        start: 0,
        confidence: '观测',
      },
      {
        name: '水冰外壳',
        material: '坚硬水冰与有机沉积物',
        description:
          '地表温度约为零下 179 摄氏度，水冰坚硬得像岩石。冰壳的厚度取决于内热、成分和潮汐形变模型。',
        color: '#b7aaa0',
        start: 0.001,
        confidence: '推断',
      },
      {
        name: '含液内部候选区',
        material: '盐水或含液体的冰泥',
        description:
          '卡西尼号的重力和潮汐数据容许深部有液态水。模型可能包含连续盐水，也可能由融水和冰共同组成。',
        color: '#568b9e',
        start: 0.03,
        confidence: '推断',
      },
      {
        name: '高压冰深层',
        material: '高压水冰与液体混合物',
        description:
          '深部压力可能使水形成比普通冰更致密的晶体。高压冰的分布取决于内部温度及盐和氨能降低熔点的程度。',
        color: '#7aaab3',
        start: 0.11,
        confidence: '推断',
      },
      {
        name: '富岩中心',
        material: '含水硅酸盐岩石',
        description:
          '许多结构模型包含大体积的富岩中心。岩石可能与水发生反应，内部温度及与上层液体连通的程度尚未知。',
        color: '#8f7667',
        start: 0.23,
        confidence: '推断',
      },
    ],
  },
  enceladus: {
    radius: 252.1,
    air: '极稀薄 · 南极喷流释放水汽与微粒',
    summary:
      '土卫二的南极裂隙会喷出水蒸气和冰粒。卡西尼号直接取样这些喷出物，还在其中检测到盐、有机物和磷酸盐。',
    layers: [
      {
        name: '明亮水冰地表',
        material: '水冰、霜和回落的微粒',
        description:
          '冰粒覆盖地面，使土卫二反射大量阳光。南极几条活跃裂缝常被称为虎纹，其喷出物也补充了土星的 E 环。',
        color: '#d5e9ef',
        start: 0,
        confidence: '观测',
      },
      {
        name: '水冰外壳',
        material: '水冰与断裂带',
        description:
          '形状和重力数据支持冰壳厚度随位置明显变化。南极喷流附近可能仅有几千米厚，较厚地带可达数十千米。',
        color: '#a5cfdc',
        start: 0.004,
        confidence: '推断',
      },
      {
        name: '冰下全球海洋',
        material: '液态盐水及溶解物质',
        description:
          '卫星自转的微小摇摆表明冰壳可与核心分开活动。喷流中的盐分与颗粒成分，为判断冰下海洋提供了线索。',
        color: '#418bac',
        start: 0.09,
        confidence: '推断',
      },
      {
        name: '多孔岩石核心',
        material: '硅酸盐岩石与孔隙流体',
        description:
          '岩石核心可能具有大量孔隙。潮汐热与海水流动能促成水岩反应，喷流中的硅微粒为热液活动提供证据。',
        color: '#8c7f70',
        start: 0.25,
        confidence: '推断',
      },
    ],
  },
  uranus: {
    radius: 25362,
    air: '以氢、氦为主 · 甲烷吸收红光',
    summary:
      '天王星的自转轴倾斜约 98°，它几乎侧着绕太阳运行。甲烷影响可见光颜色，光滑的云顶之下仍有活跃的天气。',
    layers: [
      {
        name: '上层大气与薄雾',
        material: '氢、氦、甲烷及薄雾',
        description:
          '甲烷吸收较多红光，让天王星呈淡蓝绿色。高空薄雾和甲烷云会随漫长的季节改变极区与赤道的亮度。',
        color: '#9bcbd0',
        start: 0,
        confidence: '观测',
      },
      {
        name: '深云与风暴区',
        material: '氢氦、甲烷和硫化氢云',
        description:
          '红外光谱提供了硫化氢的证据。较深的凝结云与对流可带动风暴；不同云组分所在的压力仍主要依赖模型。',
        color: '#70a8a9',
        start: 0.003,
        confidence: '推断',
      },
      {
        name: '受压流体过渡层',
        material: '受压氢氦与易挥发成分',
        description:
          '大气向内变密并逐渐富集水、甲烷或氨等成分。组成可能在宽阔区域内改变，剖面用色带提示这个过程。',
        color: '#5f8c9d',
        start: 0.065,
        confidence: '推断',
      },
      {
        name: '致密挥发物地幔',
        material: '富水、甲烷和氨的流体',
        description:
          '天王星的主体可能是高温高压下的致密混合物。水等成分可能进入离子态，导电的内部物质可参与磁场生成。',
        color: '#55749a',
        start: 0.23,
        confidence: '推断',
      },
      {
        name: '富岩中心候选区',
        material: '岩石、金属与混合流体',
        description:
          '小型富岩中心可解释部分引力数据。还存在岩石与挥发物在更深区域相互混合的模型，核心范围尚无定论。',
        color: '#988694',
        start: 0.73,
        confidence: '假说',
      },
    ],
  },
  titania: {
    radius: 788.4,
    air: '没有已确认的稳定大气',
    summary: '天卫三是天王星最大的卫星。旅行者二号拍下了梅西纳峡谷等巨型断裂地貌，显示冰壳曾经历伸展。',
    layers: [
      {
        name: '撞击与裂谷表面',
        material: '水冰和暗色覆盖物',
        description:
          '旅行者二号影像显示表面同时布满撞击坑与大型裂谷。水冰光谱与明暗变化表明冰中还混有较暗的物质。',
        color: '#bec2c8',
        start: 0,
        confidence: '观测',
      },
      {
        name: '水冰外壳',
        material: '水冰和少量可溶成分',
        description:
          '整体密度与表面光谱支持岩石和冰并存。模型中的较厚外部冰壳有隔热作用，可能帮助内部保留热量。',
        color: '#a2bac9',
        start: 0.012,
        confidence: '推断',
      },
      {
        name: '深部卤水候选层',
        material: '含盐或含氨液态水',
        description:
          '热演化研究发现，盐和氨可使部分深部水保持液态。该区域的存在及厚度尚无近距离引力或磁场观测证实。',
        color: '#5790b1',
        start: 0.28,
        confidence: '假说',
      },
      {
        name: '富岩内部',
        material: '含水硅酸盐岩石',
        description:
          '较重的岩质物质可能聚集在内部，岩石中的放射性元素衰变可提供热量。岩石和冰分离到何种程度尚未确定。',
        color: '#807d82',
        start: 0.37,
        confidence: '推断',
      },
    ],
  },
  neptune: {
    radius: 24622,
    air: '以氢、氦为主 · 含甲烷',
    summary:
      '海王星拥有太阳系最快的一批行星风，高速气流可超过每小时 1600 千米。它的颜色深浅取决于甲烷和薄雾，经典照片常提高了蓝色饱和度。',
    layers: [
      {
        name: '上层大气与甲烷云',
        material: '氢、氦与甲烷冰晶',
        description:
          '高层云可在更深、更暗的云层上投下阴影。大气甲烷吸收红光，与散射光的薄雾共同影响海王星的颜色。',
        color: '#8badd0',
        start: 0,
        confidence: '观测',
      },
      {
        name: '深云与高速风暴区',
        material: '氢氦与含硫凝结物',
        description:
          '云顶追踪显示强烈急流和演变中的暗斑风暴。其下方较暖的云层可包含含硫成分和水，压力分布仍待测量。',
        color: '#638ab8',
        start: 0.003,
        confidence: '推断',
      },
      {
        name: '受压流体过渡层',
        material: '高密度氢氦及挥发物',
        description:
          '在更深处，压力将以氢氦为主的气体压成浓密流体。富含挥发成分的深层物质可与上层流体逐渐混合。',
        color: '#55759e',
        start: 0.069,
        confidence: '推断',
      },
      {
        name: '致密挥发物地幔',
        material: '富水、氨与甲烷的流体',
        description:
          '高温高压让传统上称为冰的这些成分构成热流体。实验和模型允许其中存在导电成分，形态仍取决于压力。',
        color: '#526a9d',
        start: 0.22,
        confidence: '推断',
      },
      {
        name: '富岩中心候选区',
        material: '岩石、金属与深部流体',
        description:
          '一些内部模型将岩石和金属集中在中心，其他模型允许它们与挥发物流体混合。密度梯度仍缺少直接约束。',
        color: '#938298',
        start: 0.76,
        confidence: '假说',
      },
    ],
  },
  triton: {
    radius: 1353.4,
    air: '极稀薄 · 以氮气为主 · 含少量甲烷',
    summary:
      '海卫一沿逆行轨道绕海王星运动，可能是被捕获的柯伊伯带天体。旅行者二号曾拍摄到从南部冰原升起的暗色喷流。',
    layers: [
      {
        name: '挥发性冰覆盖层',
        material: '氮冰、甲烷冰和一氧化碳冰',
        description:
          '氮霜覆盖大片地面，并与稀薄氮气大气交换物质。太阳照射可能驱动部分冰下气体喷发，形成细长暗色条纹。',
        color: '#c2c4ac',
        start: 0,
        confidence: '观测',
      },
      {
        name: '水冰外壳',
        material: '水冰与较轻表面冰混合物',
        description:
          '观测到的挥发性霜层下方，较稳定的水冰可能构成厚外壳。外壳的厚度与热流目前主要靠物理模型估计。',
        color: '#a0bcc4',
        start: 0.003,
        confidence: '推断',
      },
      {
        name: '冰下海洋候选区',
        material: '可能含溶解盐与氨的水',
        description:
          '海卫一被捕获后曾可能强烈受热，岩石放射性衰变也能延续供热。模型允许深部保有液态水，但缺少直接测量。',
        color: '#518aa5',
        start: 0.14,
        confidence: '假说',
      },
      {
        name: '富岩内部',
        material: '硅酸盐岩石与较重矿物',
        description:
          '海卫一的平均密度比纯水冰高得多，支持内部含有大量岩石。岩石集中在核心的程度尚需新的探测数据判断。',
        color: '#857a6c',
        start: 0.29,
        confidence: '推断',
      },
    ],
  },
  pluto: {
    radius: 1188.3,
    air: '极稀薄 · 以氮气为主 · 含甲烷和一氧化碳',
    summary:
      '冥王星心形亮区中的斯普特尼克平原富含氮冰。新视野号拍到冰原上类似对流单元的多边形，以及高耸的水冰山。',
    layers: [
      {
        name: '挥发性冰原',
        material: '氮冰、甲烷冰与一氧化碳冰',
        description:
          '低温下氮和一氧化碳可以冻结在地表。氮冰在漫长时间内能够流动，在盆地形成冰川和近似蜂窝的地貌。',
        color: '#d3bcb3',
        start: 0,
        confidence: '观测',
      },
      {
        name: '水冰外壳',
        material: '坚硬的水冰与冻存挥发物',
        description:
          '水冰在冥王星温度下可形成陡峭山峰。整体密度和地形都支持较厚的水冰外壳，局部可被较软的氮冰覆盖。',
        color: '#b1bac4',
        start: 0.008,
        confidence: '推断',
      },
      {
        name: '深层海洋候选区',
        material: '可能仍有液态的水层',
        description:
          '盆地的位置、地壳伸展和热演化可由地下液态水解释。海洋能否保存至今取决于隔热条件和岩石供热。',
        color: '#5a8faa',
        start: 0.17,
        confidence: '假说',
      },
      {
        name: '岩石中心核',
        material: '硅酸盐岩石与重元素',
        description:
          '冥王星整体密度表明岩石贡献了大部分质量。铀、钍等放射性元素的丰度以及岩石结构会影响内部热演化。',
        color: '#977e74',
        start: 0.31,
        confidence: '推断',
      },
    ],
  },
}
