const marks = {
  map: 'M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3zM9 2v17m6-14v17',
  city: 'M2 21h20M4 21V10l6-2v13m0-17 8-2v19m-8-10h8M7 13v1m0 2v1m6-11v1m2-1v1m-2 7v3m2-3v3',
  layers: 'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
  terrain: 'M1 20L10 4l5 9 3-5 5 12H1M7 10l3 2 3-2',
  train: 'M5 3q7-2 14 0v14H5ZM5 11h14M12 4v7M8 14h.2m7.6 0h.2M8 17l-4 5m12-5 4 5M6 20h12',
  gem: 'M2 9l5-6h10l5 6-10 13zM2 9h20M9 3L7 9l5 13 5-13-2-6',
  tower: 'M12 2v3M3 10l9-5 9 5zM6 10v8m12-8v8M3 14h18M9 18v-4h6v4M4 18h16l2 3H2z',
  book: 'M12 6Q7 2 2 4v15q5-2 10 2 5-4 10-2V4q-5-2-10 2v15',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0zm-2 5 6 6',
  share: 'M14 5H4v16h16V11M10 14 21 3M14 3h7v7',
  focus: 'M3 9V3h6m6 0h6v6m0 6v6h-6M9 21H3v-6M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  plus: 'M5 12h14M12 5v14',
  minus: 'M5 12h14',
  x: 'M5 5l14 14m0-14L5 19',
  next: 'M9 5l7 7-7 7',
  back: 'M15 5l-7 7 7 7',
  down: 'M5 9l7 7 7-7',
  rank: 'M3 21v-9h4v9zm7 0V3h4v18zm7 0V8h4v13z',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l4 2',
  people: 'M14 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M2 21a8 8 0 0 1 16 0M17 4q5 3 0 6m1 4q4 2 4 7',
  coin: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M9 9h6v6H9z',
  compare: 'M4 6h16l-4-4M20 18H4l4 4M9 9v6m6-6v6',
  pin: 'M20 10q0 5-8 12Q4 15 4 10a8 8 0 0 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  check: 'M4 12l5 5L20 6',
  grid: 'M12 2l9 5v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10',
  play: 'M6 3l14 9-14 9z',
  pause: 'M8 4v16m8-16v16',
  save: 'M12 3v12l-5-5m5 5 5-5M3 15v6h18v-6',
}
export const icon = (k) =>
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + (marks[k] || marks.map) + '"/></svg>'
export const $ = (s) => document.querySelector(s)
export const esc = (s) =>
  String(s ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
export const fmt = (a, p = 1) =>
  Number.isFinite(a) ? a.toLocaleString('zh-CN', { maximumFractionDigits: p }) : '—'
export const btn = (cmd, text, cls = '') =>
  '<button ' +
  (text === icon('x')
    ? 'aria-label="关闭"'
    : text === icon('back')
      ? 'aria-label="返回上级"'
      : cmd === 'expand'
        ? 'aria-label="调整面板高度"'
        : '') +
  ' class="' +
  cls +
  '" data-action="' +
  esc(cmd) +
  '">' +
  text +
  '</button>'
export const urlLink = (url, label) =>
  /^https?:\/\//.test(url)
    ? '<a target="_blank" rel="noopener noreferrer" href="' + esc(url) + '">' + esc(label) + ' ↗</a>'
    : esc(label)
export const row = (action, a, b = '', pre = '') =>
  btn(action, pre + '<span>' + a + '</span><em>' + b + '</em>' + icon('next'), 'row')
export function toast(text) {
  $('#toast').textContent = text
  $('#toast').hidden = false
  clearTimeout(toast.timer)
  toast.timer = setTimeout(() => ($('#toast').hidden = true), 2600)
}
export function modal(title, html) {
  $('#modal h2').textContent = title
  $('.modal-body').innerHTML = html
  $('.modal-body').scrollTop = 0
  if (!$('#modal').open) $('#modal').showModal()
}
export async function load(name) {
  const res = await fetch('data/' + name + '.json')
  if (!res.ok) throw Error(name + ' ' + res.status)
  return res.json()
}
export function art() {
  let seed = 2163
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const hill = (height, col, offset) => {
    let d = 'M0 160',
      detail = '',
      last = 125
    for (let i = 0; i <= 360; i += 2) {
      let x = i + offset,
        h =
          height +
          Math.sin(x * 0.041) * 11 +
          Math.cos(x * 0.15) * 3 +
          Math.sin(x * 0.077) * 4 +
          Math.sin(x * 0.018 + 3) * 12 +
          rand() * 5
      d += 'L' + i + ' ' + h.toFixed(1)
      if (i > 175 && i < 325 && rand() > 0.6) {
        const y = h - 5 - rand() * 6
        detail += '<path d="M' + i + ' ' + y + 'l-3 9h2l-4 6h10l-3-6h2Z"/>'
      }
      last = h
    }
    return '<g fill="' + col + '"><path d="' + d + 'V160Z"/>' + detail + '</g>'
  }
  let pagoda = ''
  for (let i = 0; i < 5; i++)
    pagoda +=
      '<path transform="translate(261 ' +
      (51 + i * 9) +
      ') scale(' +
      (0.6 + i * 0.13) +
      ')" d="M-20 2Q-11 3 0-6Q11 3 20 2L15 5H9V14H-9V5H-15Z"/><path stroke="#e3c183" d="M257 ' +
      (55 + i * 9) +
      'v3m4 -3v3m4 -3v3"/>'
  return (
    '<svg class="art" viewBox="0 0 360 150" preserveAspectRatio="none" aria-hidden="true"><circle cx="294" cy="44" r="22" fill="#d95d3c"/><path d="M271 46h68M306 41h30M182 53h48M200 57h52" stroke="#ffefd0" stroke-width="2"/>' +
    hill(79, '#cad3bc', 1) +
    hill(95, '#96b5a1', 95) +
    hill(115, '#537f72', 10) +
    '<g fill="#245451">' +
    pagoda +
    '<path d="M260 34h2v17h-2zM235 105l21-16 45 16v32h-66Z"/></g>' +
    hill(127, '#245451', -15) +
    '<path d="M171 38q6 0 8 4 2-6 9-7m-7-6q4 0 6 2 2-4 6-4" fill="none" stroke="#4e6159"/><defs><linearGradient id="mist"><stop stop-color="#faf2dc"/><stop offset="1" stop-color="#faf2dc" stop-opacity="0"/></linearGradient></defs><rect width="248" height="150" fill="url(#mist)"/></svg>'
  )
}
