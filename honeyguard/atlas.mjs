import { MAPS, CHAPTERS } from './maps.mjs'
import { mission } from './engine.mjs'

export function atlas(chapter, profile, current) {
  const { first, count, image, name } = CHAPTERS[chapter]
  const total = profile.stars.reduce((a, b) => a + b, 0)
  const different = MAPS[current].chapter !== chapter
  const menu = CHAPTERS.map((item, i) => {
    const won = profile.stars.slice(item.first, item.first + item.count).filter(Boolean).length
    return `<button data-act="chapter${i}" class="region ${chapter === i ? 'selected' : ''}" style="--art:url(${item.image})">
      ${item.name}<small>${item.first + 1} – ${item.first + item.count}　${won}/${item.count}</small>
      </button>`
  }).join('')
  const rows = Array.from({ length: count }, (_, offset) => {
    const i = first + offset
    const { title, desc, waves } = mission(i)
    const stars = profile.stars[i]
    const record = profile.records[i]
    return `<button class="mission ${current === i ? 'here' : ''}" data-act="level${i}">
      <b>${i + 1}</b><div><strong>${title}</strong><em>${waves} 波${record ? ' · 无尽 ' + record : ''}</em><small>${desc}</small></div>
      <span class="stars">${[1, 2, 3].map((k) => `<img class="${k <= stars ? '' : 'off'}" alt="" src="assets/star.webp">`).join('')}</span>
      </button>`
  }).join('')
  return `<div class="atlas">
    <div class="journey"><b>远征地图</b><span>已通关 ${profile.stars.filter(Boolean).length} / ${MAPS.length}</span><span><img src="assets/star.webp" alt="星星">${total} / ${MAPS.length * 3}</span></div>
    <div class="regions">${menu}
    <button class="region return" data-act="${different ? 'chapter' + MAPS[current].chapter : 'back'}">回到本关<small>第 ${current + 1} 关</small></button></div>
    <div class="missions"><div class="panorama" style="--art:url(${image})">${name}</div>${rows}</div>
  </div>`
}
