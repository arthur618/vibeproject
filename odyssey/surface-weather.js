// Airless worlds cycle illumination and local ejecta instead of rain.
const cycles = {
  mercury: ['日照', '日冕辉光', '晨昏线'],
  venus: ['硫黄云海', '高空闪电', '浓雾'],
  earth: ['晴间多云', '阵雪', '暴风雪'],
  moon: ['星夜', '地照', '日冕辉光'],
  mars: ['晴空', '扬尘', '沙尘暴'],
  phobos: ['日照', '火星反照', '星夜'],
  ceres: ['星夜', '晨光', '日照'],
  io: ['硫磺雾', '火山喷发', '火山灰'],
  europa: ['星夜', '木星反照', '冰粒喷流'],
  titan: ['薄霾', '甲烷阵雨', '甲烷风暴'],
  enceladus: ['星夜', '冰粒喷流', '冰羽'],
  titania: ['晨光', '日照', '星夜'],
  triton: ['薄霾', '氮冰喷流', '冰尘'],
  pluto: ['晨光', '蓝霾', '星夜'],
}
export function weatherCycle(id) {
  const names = cycles[id] || cycles.moon
  let elapsed = 0,
    index = 0
  return (dt, advance) => {
    elapsed += dt
    if (advance || elapsed > 32) {
      elapsed = 0
      index = (index + 1) % names.length
    }
    return names[index]
  }
}
