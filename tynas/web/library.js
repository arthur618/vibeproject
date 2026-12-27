import {bytes, esc, icon, url} from './ui.js'

export const labels = {
  media:['照片图库','images'], video:['视频','film'], favorite:['收藏夹','heart'],
  files:['所有文件','folder-closed'], trash:['回收站','trash-2'],
  albums:['我的相册','album'], album:['相册','album']
}
export const sorts = {newest:'最新优先', oldest:'最早优先', name:'文件名称', size:'文件大小'}
export const last = path => path.split('/').pop()
export const route = (view, folder='') => '#' + view + (folder ? '/' + encodeURIComponent(folder) : '')
export const date = t => new Date(t*1000).toLocaleDateString('zh-CN', {year:'numeric',month:'long',day:'numeric'})
const weekday = t => new Date(t*1000).toLocaleDateString('zh-CN',{weekday:'long'})
const duration = t => [Math.floor(t/3600)||null, Math.floor(t/60)%60, Math.floor(t%60)].filter(n=>n!==null).map(n=>String(n).padStart(2,'0')).join(':')

export function action(task, name, label, size=18, text=false, extra='') {
  return `<button type="button" class="${text?'text-btn':'ib'} ${extra}" data-do="${task}" aria-label="${label}" title="${label}">${icon(name,size)}${text?label:''}</button>`
}

export function navigation(views, view) {
  return views.map(key => `<a href="#${key}" ${key===view || key==='albums' && view==='album'?'aria-current="page"':''}>${icon(labels[key][1],21)}<span>${labels[key][0]}</span></a>`).join('')
}

export function shortcuts(albums, total, active) {
  return albums.map(a => `<a href="${route('album',a.path)}" title="${esc(a.path)}" ${active === a.path?'aria-current="page"':''}>${thumb(a.cover)}<span>${esc(last(a.path))}</span></a>`).join('') +
    (total>albums.length ? `<a href="#albums" class="see-all">查看全部 ${total} 个相册 ${icon('chevron-right',15)}</a>` :
     !total ? '<button data-do="newAlbum" class="see-all">创建第一个相册</button>' : '')
}

export function device(s) {
  const used = s ? Math.max(0,s.total-s.free) : 0
  return `<button class="device-body" data-do="settings">
    <div>${icon('hard-drive',21)}<b>Mac mini</b><i class="${s?'online':''}"></i><span>${s?(s.scanning?'扫描中':'在线'):'离线'}</span></div>
    ${s?`<progress value="${used}" max="${s.total}"></progress><small>已用 ${bytes(used)} / ${bytes(s.total)}</small>`:''}
    </button><button data-do="settings" class="settings">${icon('settings',20)}设置</button>`
}

export function feature(albums,index) {
  const album = albums[index]
  return `<a href="${route('album',album.path)}">
    <img src="${url(album.cover,album.cover.kind==='video'?'thumb':'preview')}" alt="" fetchpriority="high">
    <span class="memory-label">${icon('sparkles',16)}精选回忆</span>
    <div class="memory-name"><h2>${esc(last(album.path))}</h2><span>${date(album.taken)}<i></i>${album.count} 项</span></div>
    </a>${albums.length>1?`<div class="memory-controls">${action('prev','chevron-left','上一组回忆')}${action('next','chevron-right','下一组回忆')}</div>`:''}`
}

export function toolbar({view,folder,sort,layout,query}) {
  const paths = folder.split('/')
  const trail = `<a href="#files">${labels.files[0]}</a>` + (folder ? paths.map((n,i)=>`${icon('chevron-right',14)}<a href="${route('files',paths.slice(0,i+1).join('/'))}">${esc(n)}</a>`).join('') : '')
  const left = view==='files' ? `<div class="crumbs">${trail}</div>` :
    view==='album' ? `<a class="back" href="#albums">${icon('arrow-left',17)}我的相册</a>` :
    view==='trash' ? '<span class="notice">保留原文件，可随时还原</span>' :
    view==='albums' ? '<span class="notice">含照片或视频的文件夹自动显示为相册</span>' :
    `<h2>${query?'搜索结果':({media:'时间线',video:'全部视频',favorite:'我的收藏'})[view]}</h2>`
  return left + `<div class="controls">
    ${!['trash','albums'].includes(view) ? action('select','check-square','选择文件',18) : ''}
    ${view==='files' ? action('mkdir','folder-plus','新建文件夹',19) : ''}
    ${view==='albums' ? action('newAlbum','plus','新建相册',18,true) :
    `<label class="sort" title="排序">${icon('arrow-down-up',17)}<span>${sorts[sort]}</span>${icon('chevron-down',14)}
      <select aria-label="排序">${Object.entries(sorts).map(([k,v])=>`<option value="${k}" ${k===sort?'selected':''}>${v}</option>`).join('')}</select></label>
    <div class="layouts">${Object.entries({grid:['layout-grid','网格'],dense:['grid-3x3','紧凑网格'],list:['list','列表']}).map(([k,[ic,title]])=>action(k,ic,title,17,false,k===layout?'active':'')).join('')}</div>`}
  </div>`
}

function thumb(item) {
  if(['photo','video'].includes(item.kind)) return `<img alt="" src="${url(item,'thumb')}" loading="lazy" decoding="async">`
  const ext = item.name.split('.').pop().toLowerCase()
  const glyph = item.kind==='folder'?'folder':({pdf:'file-text',txt:'file-text',doc:'file-text',docx:'file-text',xlsx:'file-spreadsheet',zip:'file-archive',mp3:'music',pptx:'presentation'})[ext] || 'file'
  return `<span class="glyph">${icon(glyph,38)}</span>`
}

function tile(item, list, view) {
  const trash = view==='trash'
  const label = esc(item.name)
  const media = ['photo','video'].includes(item.kind)
  const caption = list || !media || ['files','trash'].includes(view)
  const heart = item.favorite?`<span class="loved">${icon('heart',17)}</span>`:''
  const badge = item.kind==='video'?`<span class="duration">${icon('play',11)}${item.duration?duration(item.duration):'视频'}</span>`:''
  const small = trash?esc(item.path):item.kind==='folder'?'文件夹':bytes(item.size)
  return `<article data-id="${item.id}" class="${list?'line':'tile'}">
    <button class="entry" data-do="${trash?'restore':'view'}" title="${label}" aria-label="${label}">
    <span class="visual">${trash?`<span class="glyph">${icon(item.kind==='photo'?'image':item.kind,36)}</span>`:thumb(item)}${!list&&!trash?heart+badge:''}</span>
    ${caption?`<span class="caption"><b>${label}</b><small>${small}</small></span>`:''}
    ${list?`<span class="date">${date(item.modified)}</span>`:''}
    </button>
    <div class="tile-actions">${trash?action('restore','rotate-ccw','还原'):(
      (item.kind!=='folder'?action('heart','heart',item.favorite?'取消收藏':'收藏',17,false,item.favorite?'selected':''):'')+
      action('options','ellipsis','更多操作'))}</div></article>`
}

export function listing(items, {view,sort,layout}) {
  if (view==='albums') return '<div class="albums">'+items.map(a=>`<a href="${route('album',a.path)}">
    ${thumb(a.cover)}<b>${esc(last(a.path))}</b><small>${a.count} 项 · ${esc(a.path)}</small></a>`).join('')+'</div>'
  const list = layout==='list'
  const grouped = !list && !['files','trash'].includes(view) && ['newest','oldest'].includes(sort)
  const groups = new Map()
  for (const item of items) {
    const key = grouped ? date(item.taken) : ''
    if(!groups.has(key)) groups.set(key, [])
    groups.get(key).push(item)
  }
  return [...groups].map(([key, group])=>`<section class="day">
    ${key?`<h3>${key}<span>${weekday(group[0].taken)}</span></h3>`:''}
    <div class="${list?'rows':'grid '+layout}">${group.map(i=>tile(i,list,view)).join('')}</div></section>`).join('')
}

export function empty({view,query}, error) {
  const [title,subtitle] = error ? ['无法连接资料库',error] : query ? ['没有匹配的结果','试试更短的文件名'] : ({
    files:['文件夹为空','可拖放文件到这里'], favorite:['还没有收藏','点按照片或文件上的爱心，方便下次查找'],
    albums:['还没有相册','创建文件夹并上传照片，即可在这里查看'],
    trash:['回收站为空','移除的内容会保留在这里'], video:['还没有视频','上传后可在这里直接播放'],
    album:['相册为空','上传照片或视频，留住这一刻'], media:['开始你的家庭图库','上传照片和视频，按拍摄日期轻松回看']
  })[view]
  const button = error?action('refresh','refresh-cw','重试',18,true):query ?
    action('clear','x','清除搜索',17,true):view==='albums'?action('newAlbum','plus','新建相册',18,true):
    ['trash','favorite'].includes(view)?'':action('pick','upload','上传文件',18,true)
  return `<div class="empty">${icon(error?'hard-drive':query?'search':labels[view][1],46)}
    <h2>${title}</h2><p>${esc(subtitle)}</p>${button}</div>`
}
