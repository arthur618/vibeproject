import { api, bytes, icon, url } from './ui.js'

let active

export function closeViewer() {
  active?.()
}

function tool(id, glyph, label) {
  return `<button type="button" data-viewer="${id}" aria-label="${label}" title="${label}">${icon(glyph, 21)}</button>`
}

function details(container, item) {
  const date = seconds => new Date(seconds * 1000).toLocaleString('zh-CN', {hour12:false})
  const fields = [
    ['文件名', item.name],
    ['类型', {photo:'照片', video:'视频', file:'文件'}[item.kind]],
    ['大小', bytes(item.size)],
    ['分辨率', item.width && item.height ? item.width + ' × ' + item.height : null],
    ['时长', item.duration ? Math.floor(item.duration / 60) + ':' + String(Math.floor(item.duration % 60)).padStart(2, '0') : null],
    ['拍摄时间', item.kind !== 'file' && item.taken && item.taken !== item.modified ? date(item.taken) : null],
    ['修改时间', date(item.modified)],
    ['位置', '/' + item.path.split('/').slice(0, -1).join('/')]
  ]
  container.replaceChildren()
  for (const [key, value] of fields) {
    if (!value) continue
    const dt = document.createElement('dt')
    const dd = document.createElement('dd')
    dt.textContent = key
    dd.textContent = value
    container.append(dt, dd)
  }
}

export function openViewer({items, index, onChange, onDelete}) {
  closeViewer()
  if (!items[index]) return
  const entries = items.slice()
  const view = document.createElement('dialog')
  view.className = 'tn-view'
  view.setAttribute('aria-label', '文件预览')
  view.innerHTML = `
    <header>
      ${tool('close', 'x', '关闭')}
      <div class="tn-caption" aria-live="polite"><b></b><span></span></div>
      ${tool('favorite', 'heart', '收藏')}
      ${tool('details', 'info', '文件信息')}
      <a download title="下载原文件" aria-label="下载原文件">${icon('download', 21)}</a>
      ${tool('delete', 'trash-2', '移至回收站')}
    </header>
    <div class="tn-stage">
      <div class="tn-content"></div>
      <div role="status" class="tn-loading"></div>
    </div>
    <footer>
      ${tool('prev', 'chevron-left', '上一个')}
      <div class="tn-zoom">
        ${tool('out', 'minus', '缩小')}
        <button data-viewer="reset" title="重置缩放" aria-label="重置缩放">100%</button>
        ${tool('in', 'plus', '放大')}
      </div>
      <button data-viewer="compatible">兼容播放</button>
      ${tool('next', 'chevron-right', '下一个')}
    </footer>
    <section class="tn-info" hidden aria-label="文件信息">
      <div><h2>文件信息</h2>${tool('hide', 'x', '关闭信息')}</div>
      <dl></dl>
    </section>
    <div class="tn-notice" role="alert" hidden></div>`
  document.body.append(view)
  const find = query => view.querySelector(query)
  const action = id => find('[data-viewer="' + id + '"]')
  const content = find('.tn-content')
  const loading = find('.tn-loading')
  const info = find('.tn-info')
  const zoomTools = find('.tn-zoom')
  const pending = new Set()
  let image, media, controller, noticeTimer
  const gestures = attachGestures(content, () => image, move, close, (scale) => {
    action('reset').textContent = Math.round(scale * 100) + '%'
    action('out').disabled = scale <= 1
    action('in').disabled = scale >= 6
  })
  function cleanup() {
    controller?.abort()
    if (media) {
      media.onerror = null
      media.pause()
      media.removeAttribute('src')
      media.load()
      media = null
    }
    image = null
    gestures.reset()
    content.replaceChildren()
  }

  function close() {
    if (active !== close) return
    active = null
    document.removeEventListener('keydown', onKeydown)
    clearTimeout(noticeTimer)
    cleanup()
    gestures.disconnect()
    view.close()
    view.remove()
  }

  function showInfo(show) {
    info.hidden = !show
    action('details').setAttribute('aria-expanded', String(show))
    if (show) action('hide').focus()
    else action('details').focus()
  }

  function move(delta) {
    if (!entries[index + delta]) return
    index += delta
    render()
  }

  function updateHeart() {
    const item = entries[index]
    const control = action('favorite')
    control.disabled = pending.has(item.id)
    control.setAttribute('aria-pressed', String(!!item.favorite))
    control.title = item.favorite ? '取消收藏' : '收藏'
    control.setAttribute('aria-label', control.title)
  }

  async function favorite() {
    const from = index
    const item = entries[from]
    if (pending.has(item.id)) return
    pending.add(item.id)
    updateHeart()
    try {
      const updated = await api('/api/items/' + encodeURIComponent(item.id), {
        method:'PATCH', body:{favorite:!item.favorite}
      })
      entries[from] = updated
      onChange(updated)
    } catch (error) {
      const notice = find('.tn-notice')
      notice.textContent = error.message || '收藏失败，请稍后再试'
      notice.hidden = false
      clearTimeout(noticeTimer)
      noticeTimer = setTimeout(() => { notice.hidden = true }, 3500)
    } finally {
      pending.delete(item.id)
      updateHeart()
    }
  }

  function render(compatible = false) {
    cleanup()
    controller = new AbortController()
    const {signal} = controller
    const item = entries[index]
    const download = find('header a')
    download.href = url(item, 'download')
    download.download = item.name
    find('.tn-caption b').textContent = item.name
    find('.tn-caption span').textContent = `${index+1} / ${entries.length} · ${bytes(item.size)}`
    details(find('dl'), item)
    updateHeart()
    action('next').disabled = index === entries.length - 1
    action('prev').disabled = index === 0
    action('next').hidden = action('prev').hidden = entries.length <= 1
    action('compatible').hidden = true
    zoomTools.hidden = true
    content.dataset.kind = item.kind
    loading.textContent = '正在载入…'
    loading.hidden = false

    function fallback(message, canRetry = true) {
      if (signal.aborted) return
      loading.hidden = action('compatible').hidden = true
      content.dataset.kind = 'file'
      const card = document.createElement('div')
      card.className = 'tn-unsupported'
      card.innerHTML = `${icon('file', 52)}<b></b><small></small><p></p>
        <div><a download>${icon('download', 17)}下载原文件</a>${canRetry ? '<button data-viewer="retry">重试</button>' : ''}</div>`
      card.querySelector('b').textContent = item.name
      card.querySelector('small').textContent = bytes(item.size)
      card.querySelector('p').textContent = message
      const link = card.querySelector('a')
      link.href = download.href
      link.download = item.name
      content.replaceChildren(card)
    }

    if (item.kind === 'photo') {
      const photo = document.createElement('img')
      photo.draggable = false
      photo.alt = item.name
      photo.decoding = 'async'
      photo.onload = () => {
        if (signal.aborted) return
        image = photo
        loading.hidden = true
        zoomTools.hidden = false
        gestures.reset()
      }
      let triedOriginal = false
      photo.onerror = () => {
        if (signal.aborted) return
        if (triedOriginal) return fallback('无法载入照片')
        triedOriginal = true
        photo.src = url(item, 'raw')
      }
      photo.src = url(item, 'preview')
      content.append(photo)
    } else if (item.kind === 'video' || /\.(mp3|m4a|wav|ogg|flac|aac)$/i.test(item.name)) {
      const isVideo = item.kind === 'video'
      if (isVideo && !/\.(mp4|m4v|mov|webm|ogv)$/i.test(item.name)) compatible = true
      const player = document.createElement(isVideo ? 'video' : 'audio')
      media = player
      player.controls = true
      player.playsInline = true
      player.preload = 'metadata'
      if (isVideo) player.poster = url(item, 'thumb')
      if (compatible) loading.textContent = '正在准备兼容版本，大视频可能需要几分钟…'
      action('compatible').hidden = !isVideo
      action('compatible').disabled = compatible
      action('compatible').textContent = compatible ? '兼容模式' : '兼容播放'
      player.onloadedmetadata = player.oncanplay = () => {
        if (!signal.aborted) loading.hidden = true
      }
      player.onerror = () => {
        if (signal.aborted) return
        if (isVideo && !compatible) render(true)
        else fallback('浏览器无法播放此文件')
      }
      content.append(player)
      player.src = url(item, compatible ? 'compatible' : 'raw')
    } else if (item.size <= 1024 * 1024 && /\.(txt|md|csv|json|srt|log|yaml|yml|xml)$/i.test(item.name)) {
      fetch(url(item, 'raw'), {signal}).then(response => {
        if (!response.ok) throw new Error()
        return response.text()
      }).then(text => {
        if (signal.aborted) return
        const pre = document.createElement('pre')
        pre.textContent = text || '空文件'
        loading.hidden = true
        content.append(pre)
      }).catch(() => fallback('无法载入文本'))
    } else fallback('此文件暂不支持在线预览', false)
  }

  view.onclick = event => {
    const control = event.target.closest('button')
    if (!info.hidden && !info.contains(event.target)) {
      showInfo(false)
      if (event.target.closest('.tn-stage') || control === action('details')) return
    }
    switch (control?.dataset.viewer) {
      case 'close': close(); break
      case 'prev': move(-1); break
      case 'next': move(1); break
      case 'out': gestures.zoom(1/1.5); break
      case 'in': gestures.zoom(1.5); break
      case 'reset': gestures.reset(); break
      case 'details': showInfo(true); break
      case 'hide': showInfo(false); break
      case 'favorite': favorite(); break
      case 'retry': render(); break
      case 'compatible': render(true); break
      case 'delete': close(); onDelete(entries[index]); break
    }
  }
  function onKeydown(event) {
    // A control can lose focus when it is disabled during navigation.
    if (event.target !== document.body && !view.contains(event.target)) return
    if (event.altKey || event.metaKey || event.ctrlKey || event.target === media) return
    switch (event.key) {
      case 'ArrowLeft': move(-1); break
      case 'ArrowRight': move(1); break
      case '+': case '=': gestures.zoom(1.5); break
      case '-': gestures.zoom(1/1.5); break
      case '0': gestures.reset(); break
      default: return
    }
    event.preventDefault()
  }
  document.addEventListener('keydown', onKeydown)
  view.oncancel = event => {
    event.preventDefault()
    if (!info.hidden) showInfo(false)
    else close()
  }
  view.onclose = close
  active = close
  view.showModal()
  render()
}

// All touch and wheel coordinates are relative to the center of the image
// viewport. Preserve the point under the fingers while zooming and panning.
function attachGestures(surface, getImage, move, close, onZoom) {
  const pointers = new Map()
  let scale = 1, x = 0, y = 0
  let gesture, lastTap
  const limit = (v, range) => Math.max(-range, Math.min(range, v))
  const distance = (a, b) => Math.hypot(b.x - a.x, b.y - a.y)
  function draw() {
    const photo = getImage()
    if (photo) {
      x = limit(x, Math.max(0, (photo.offsetWidth * scale - surface.clientWidth) / 2))
      y = limit(y, Math.max(0, (photo.offsetHeight * scale - surface.clientHeight) / 2))
      photo.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${scale})`
    }
    surface.classList.toggle('tn-magnified', scale > 1)
    onZoom(scale)
  }
  function reset() {
    pointers.clear()
    gesture = lastTap = null
    x = y = 0
    scale = 1
    draw()
  }
  function zoom(factor, anchor = {x:0, y:0}, center = anchor) {
    if (!getImage()) return
    const next = Math.max(1, Math.min(6, scale * factor))
    x = center.x + (x - anchor.x) * next / scale
    y = center.y + (y - anchor.y) * next / scale
    scale = next
    draw()
  }
  function point(event) {
    const box = surface.getBoundingClientRect()
    return {x:event.clientX - box.left - box.width / 2, y:event.clientY - box.top - box.height / 2}
  }
  function shape() {
    const [a, b] = pointers.values()
    return b ? {x:(a.x+b.x)/2, y:(a.y+b.y)/2, span:distance(a,b)} : a
  }
  surface.onwheel = event => {
    if (!getImage()) return
    event.preventDefault()
    zoom(Math.exp(-event.deltaY * 0.002), point(event))
  }
  surface.onpointerdown = event => {
    if (event.button !== 0 || surface.dataset.kind === 'file' || pointers.size >= 2) return
    if (event.target.tagName === 'VIDEO' && (event.pointerType === 'mouse' || event.clientY > event.target.getBoundingClientRect().bottom - 66)) return
    pointers.set(event.pointerId, point(event))
    if (getImage()) surface.setPointerCapture(event.pointerId)
    gesture = {start:shape(), last:shape(), time:event.timeStamp, pinch:pointers.size === 2}
  }
  surface.onpointermove = event => {
    if (!pointers.has(event.pointerId)) return
    pointers.set(event.pointerId, point(event))
    const next = shape()
    const prev = gesture.last
    if (prev.span || scale > 1) zoom(prev.span ? next.span / prev.span : 1, prev, next)
    gesture.last = next
  }
  surface.onpointerup = event => {
    if (!pointers.delete(event.pointerId)) return
    if (pointers.size) {
      gesture.last = shape()
      return
    }
    if (gesture.pinch) return
    const end = point(event)
    const dx = end.x - gesture.start.x
    const dy = end.y - gesture.start.y
    const elapsed = event.timeStamp - gesture.time
    if (getImage() && elapsed < 320 && Math.hypot(dx,dy) < 10) {
      if (lastTap && event.timeStamp - lastTap.time < 340 && distance(lastTap,end) < 34) {
        zoom(scale > 1 ? 1/scale : 2.5, end)
        lastTap = null
      } else lastTap = {...end, time:event.timeStamp}
    } else if (scale === 1 && elapsed < 850) {
      if (Math.abs(dx) > 54 && Math.abs(dx) > Math.abs(dy)*1.5) move(dx < 0 ? 1 : -1)
      else if (dy > 105 && dy > Math.abs(dx)*2) close()
    }
  }
  surface.onpointercancel = () => pointers.clear()
  const observer = new ResizeObserver(draw)
  observer.observe(surface)
  return {reset, zoom, disconnect:() => observer.disconnect()}
}
