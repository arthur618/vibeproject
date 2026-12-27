import paths from './icons.js'

export const esc = text => String(text).replace(/[&<>"']/g, c => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
})[c])

export function icon(name, size=20) {
  return `<svg class="icon" aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${paths[name] || paths.file}</svg>`
}

export function bytes(num) {
  const power = Math.min(5, Math.max(0, Math.floor(Math.log(num || 1) / Math.log(1024))))
  return Number((num / 1024 ** power).toFixed(1)) + ' ' + ['B','KB','MB','GB','TB','PB'][power]
}

export function url(item, variant) {
  const base = '/api/items/' + encodeURIComponent(item.id)
  return variant === 'download' ? base + '/raw?download=1' : base + '/' + variant + '?v=' + item.modified
}

let timeout
export function toast(message) {
  const note = document.querySelector('#toast')
  note.textContent = message
  note.hidden = false
  clearTimeout(timeout)
  timeout = setTimeout(() => { note.hidden = true }, 2900)
}

export async function api(path, {body, headers, ...options}={}) {
  const response = await fetch(path, {
    ...options, headers: {'X-Tynas':'1', ...(body !== undefined && {'Content-Type':'application/json'}), ...headers},
    body: body === undefined ? undefined : JSON.stringify(body)
  })
  const data = await response.json().catch(() => null)
  if (!response.ok) {
    if (response.status === 401 && path !== '/api/login') window.dispatchEvent(new Event('signedout'))
    throw Object.assign(new Error(typeof data?.detail === 'string' ? data.detail :
      response.status === 422 ? '输入格式有误，请检查名称和长度' : '操作失败，请重试'), {status:response.status})
  }
  return data
}
