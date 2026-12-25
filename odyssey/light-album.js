// Keep pictures outside odyssey.v1. Normal saves do not serialize them,
// and a storage quota error cannot erase the pilot's existing collection.
export function lightAlbum(layers, eclipse = false) {
  const prefix = eclipse ? 'odyssey.pluto.photo.' : 'odyssey.solar.photo.'
  const total = ' / ' + layers.length
  const key = (i) => prefix + i
  const photos = layers.map((_, i) => {
    try {
      const card = JSON.parse(localStorage.getItem(key(i)))
      if (
        Number.isFinite(card?.km) &&
        typeof card?.url === 'string' &&
        card.url.startsWith('data:image/jpeg;base64,')
      )
        return card
    } catch {}
    return null
  })
  const count = () => photos.filter(Boolean).length
  return {
    count,
    has: (i) => !!photos[i],
    // Called synchronously after drawing the ship, before the WebGL
    // buffer is discarded. The surrounding HTML instruments stay out.
    shoot(canvas, i, km) {
      const image = document.createElement('canvas')
      const scale = Math.min(1, 960 / Math.max(canvas.width, canvas.height))
      image.width = Math.round(canvas.width * scale)
      image.height = Math.round(canvas.height * scale)
      try {
        image.getContext('2d').drawImage(canvas, 0, 0, image.width, image.height)
        const url = image.toDataURL('image/jpeg', 0.88)
        if (!url.startsWith('data:image/jpeg;base64,')) throw Error()
        photos[i] = { url, km }
      } catch {
        return '未能拍摄 · 请稍后再试'
      }
      try {
        localStorage.setItem(key(i), JSON.stringify(photos[i]))
      } catch {
        return '存储空间不足 · 本次照片可在藏品中下载'
      }
      return '已拍摄' + layers[i].name + '　' + count() + total + ' · 藏品中查看'
    },
    panel() {
      const log = document.createElement('section')
      log.id = eclipse ? 'eclipseLog' : 'lightLog'
      const title = document.createElement('b')
      title.textContent = (eclipse ? '冥卫一日食　' : '太阳航拍　') + count() + total
      const hint = document.createElement('p')
      hint.textContent = count()
        ? eclipse
          ? '点照片下载。每个阶段保留最近一张。'
          : '点照片下载。每层保留最近一次拍摄。'
        : eclipse
          ? '在冥王星低空开启追影巡游，拍下入影、全食和出影。'
          : '进入太阳后选「潜入日心」或「追光升空」，领航中点「拍摄此层」留影。'
      log.append(title, hint)
      const grid = document.createElement('div')
      layers.forEach(({ name }, i) => {
        const card = photos[i]
        const tile = document.createElement(card ? 'a' : 'span')
        if (card) {
          const image = document.createElement('img')
          image.alt = name + '航拍'
          tile.href = image.src = card.url
          tile.download = '星海漫游-' + name + '.jpg'
          tile.append(image)
        }
        const caption = document.createElement('strong')
        caption.textContent = name
        tile.append(caption)
        const tag = document.createElement('small')
        tag.textContent = card
          ? eclipse
            ? '离地 ' + Math.round(card.km * 1000) + ' m'
            : '光球' +
              (card.km < 0 ? '上 ' : '下 ') +
              Math.abs(Math.round(card.km)).toLocaleString('en-US') +
              ' km'
          : '待拍摄'
        tile.append(tag)
        grid.append(tile)
      })
      if (count()) log.append(grid)
      return log
    },
  }
}
