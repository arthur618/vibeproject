import {api, bytes, esc, icon, toast, url} from './ui.js'
import {action, device, empty, feature, labels, last, listing, navigation, route, shortcuts, toolbar} from './library.js'
import {pickFolder,selectItem,toggleSelection} from './organize.js'
import {createTransfers} from './transfers.js'
import {openViewer, closeViewer} from './viewer.js'

const $ = selector => document.querySelector(selector)
const search = $('.search input'), modal = $('#modal')
const state = {view:'media', folder:'', layout:'grid', query:'', sort:'newest'}
let items = [], albums = [], position = 0, stats, pageTotal = 0
let signedIn = false, busy = false, generation = 0, progress = 0
let recheck, refreshTimer, queryTimer, controller
const PAGE = 80
const destination = () => ['files','album'].includes(state.view) ? state.folder : ''
const msg = err => err.status ? err.message : '请检查网络连接后重试'
const run = fn => Promise.resolve().then(fn).catch(err => {
  if (err.status!==401 && err.name!=='AbortError') toast(msg(err))
})
const transfers = createTransfers({
  onChange() {
    clearTimeout(refreshTimer)
    refreshTimer = setTimeout(refreshWhenIdle,300)
  },
  onProgress(count) {
    progress = count
    $('#queue').classList.toggle('pending',count>0)
  }
})
$('#queue').innerHTML = icon('arrow-up-down')
$('#mobile-settings').innerHTML = icon('settings')
$('#mobile-search').innerHTML = $('.search span').innerHTML = icon('search',19)
$('#upload').innerHTML = icon('upload',18)+'<span>上传</span>'
$('#album-side button').innerHTML = icon('plus',17)
$('.secret button').innerHTML = icon('eye',18)

function signout() {
  toggleSelection(false)
  signedIn=false
  generation++
  controller?.abort()
  clearTimeout(recheck)
  clearTimeout(refreshTimer)
  closeViewer()
  transfers.clear()
  modal.close()
  modal.replaceChildren()
  items=[]; albums=[]; stats=null
  for (const key of ['content','device','feature','shortcuts','tools','total','more']) $('#'+key).replaceChildren()
  $('#workspace').hidden=true
  $('#login').hidden=false
  $('#signin').reset()
  $('.secret input').type='password'
  $('.secret button').innerHTML=icon('eye',18)
  $('#signin small').textContent=''
  document.title='TyNAS · 家庭存储'
}

window.addEventListener('signedout',signout)
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch(()=>{/* Browsing still works if disabled. */})
}
$('#signin').onsubmit=async event=>{
  event.preventDefault()
  const submit = $('#signin .primary')
  submit.disabled=true
  try {
    await api('/api/login',{method:'POST',body:{password:$('.secret input').value}})
    $('#signin').reset()
    enter()
  } catch (e) {
    $('#signin small').textContent=msg(e)
  } finally { submit.disabled=false }
}
function enter() {
  signedIn=true
  $('#login').hidden=true
  $('#workspace').hidden=false
  navigate()
}
function navigate() {
  if (!signedIn) return
  closeViewer()
  modal.close()
  const [key, arg] = location.hash.slice(1).split('/')
  state.view = Object.hasOwn(labels,key) ? key : 'media'
  state.folder = ''
  if (['files','album'].includes(state.view) && arg) {
    try { state.folder=decodeURIComponent(arg) } catch { state.view='files' }
  }
  state.sort = 'newest'
  state.layout = ['files','trash'].includes(state.view) ? 'list' : 'grid'
  state.query = search.value = ''
  clearTimeout(queryTimer)
  search.placeholder = state.view==='albums'?'搜索相册':state.view==='media'?'搜索照片和视频':'搜索'+labels[state.view][0]
  $('#bar').classList.remove('searching')
  $('#mobile-search').innerHTML=icon('search',19)
  $('#mainnav').innerHTML=navigation(['media','video','favorite','files','trash'],state.view)
  $('#bottom').innerHTML=navigation(['media','video','albums','favorite','files'],state.view)
  const title = state.view==='album' ? last(state.folder) : labels[state.view][0]
  $('.heading h1').textContent = title
  document.title= title + ' · TyNAS'
  window.scrollTo(0,0)
  refresh(true)
}
window.addEventListener('hashchange',navigate)
window.addEventListener('pageshow',event=>{
  if(event.persisted) api('/api/session').then(enter).catch(signout)
})

function showFeature() {
  const show=state.view==='media' && !state.query && albums.length && items.length
  $('#feature').hidden=!show
  $('#feature').innerHTML=show?feature(albums,position):''
}

async function loadPage(offset,signal) {
  const {view,folder,sort,query:q}=state
  const endpoint=view==='albums'?'/api/albums':'/api/items'
  const params=new URLSearchParams({view,folder,sort,q,offset,limit:PAGE})
  return api(endpoint+'?'+params,{signal})
}

function draw(append=null) {
  $('#total').textContent=pageTotal.toLocaleString()+' 项'
  $('#tools').innerHTML=toolbar(state)
  const content=$('#content')
  if(!items.length) content.innerHTML=empty(state)
  else if (!append) content.innerHTML=listing(items,state)
  else {
    const fragment=document.createElement('div')
    fragment.innerHTML=listing(append,state)
    const previous=content.lastElementChild, next=fragment.firstElementChild
    if(next && next.querySelector('h3')?.textContent===previous.querySelector('h3')?.textContent) {
      const dest=state.view==='albums'?previous:previous.lastElementChild
      dest.append(...(state.view==='albums'?next:next.lastElementChild).children)
      next.remove()
    }
    content.append(...fragment.children)
  }
  $('#more').innerHTML=items.length<pageTotal?action('more','chevron-down','加载更多',16,true):''
}

async function more(){
  if(busy || items.length>=pageTotal || !signedIn) return
  busy=true
  const id=generation
  try {
    const page=await loadPage(items.length, controller.signal)
    if(id!==generation) return
    pageTotal=page.total
    items.push(...page.items)
    draw(page.items)
  } finally { if(id===generation) busy=false }
}
new IntersectionObserver(([entry])=>{
  if(entry.isIntersecting) run(more)
},{rootMargin:'300px'}).observe($('#more'))

// A long index pass or a concurrent upload should never clear the user's
// selection, move them to the first page, or replace content under a dialog.
function refreshWhenIdle() {
  if(!signedIn) return
  clearTimeout(recheck)
  if (document.hidden || busy || window.scrollY>350 || $('#content.selecting') || $('dialog[open]')) {
    recheck=setTimeout(refreshWhenIdle,1000)
    return
  }
  refresh()
}

async function refresh(reset=false) {
  if(!signedIn) return
  clearTimeout(recheck)
  clearTimeout(refreshTimer)
  toggleSelection(false)
  const id=++generation
  controller?.abort()
  controller=new AbortController()
  const {signal}=controller
  busy=true
  if(reset) {
    items=[]; pageTotal=0
    $('#content').innerHTML='<div class="waiting">正在读取…</div>'
    $('#total').textContent=''
    $('#tools').innerHTML=toolbar(state)
    $('#more').replaceChildren()
    $('#feature').hidden=true
  }
  try {
    const [page,s,groups]=await Promise.all([loadPage(0,signal), api('/api/stats',{signal}),
      api('/api/albums?limit=6',{signal})])
    if(id!==generation) return
    const firstPageOnly=reset || items.length<=PAGE
    items=page.items
    pageTotal=page.total
    stats=s
    const current=albums[position]?.path
    albums=groups.items
    position=albums.findIndex(a=>a.path===current)
    if(position<0) position=albums.length>1 ? 1 : 0
    $('#shortcuts').innerHTML=shortcuts(albums,groups.total,state.view==='album'?state.folder:null)
    $('#device').innerHTML=device(s)
    showFeature()
    draw()
    if(!firstPageOnly && items.length<pageTotal) window.scrollTo(0,0)
    if(s.scanning) recheck=setTimeout(refreshWhenIdle,5000)
  } catch(e) {
    if(id!==generation || e.status===401) return
    stats=null
    $('#device').innerHTML=device(null)
    $('#shortcuts').replaceChildren()
    $('#content').innerHTML=empty(state,msg(e))
    $('#feature').hidden=true
    $('#more').replaceChildren()
    pageTotal=0
  } finally { if(id===generation) busy=false }
}

function setQuery(){
  state.query=search.value.trim()
  window.scrollTo(0,0)
  refresh(true)
}
search.oninput=()=>{
  clearTimeout(queryTimer)
  queryTimer=setTimeout(setQuery,220)
}
search.onkeydown=e=>{
  if(e.key==='Enter') {clearTimeout(queryTimer);setQuery();search.blur()}
  if(e.key==='Escape') {search.value='';setQuery();$('#bar').classList.remove('searching');$('#mobile-search').innerHTML=icon('search',19)}
}
$('#tools').onchange=e=>{state.sort=e.target.value;refresh(true)}
document.addEventListener('keydown',e=>{
  if(!signedIn || $('dialog[open]') || e.target.tagName==='INPUT')return
  if(e.key==='Escape')toggleSelection(false)
  if(e.key==='/' && !e.metaKey && !e.ctrlKey){e.preventDefault();doSearch()}
})
function doSearch() {
  $('#bar').classList.add('searching')
  $('#mobile-search').innerHTML=icon('x',20)
  search.focus()
}
function update(updated) {
  const index=items.findIndex(i=>i.id===updated.id)
  if(index===-1)return
  if(state.view==='favorite' && !updated.favorite){
    items.splice(index,1)
    pageTotal--
    draw()
  } else {
    items[index]=updated
    const el=$('[data-id="'+updated.id+'"]')
    if(el){
      const button=el.querySelector('[data-do=heart]')
      button?.classList.toggle('selected',updated.favorite)
      if(button) button.title=button.ariaLabel=updated.favorite?'取消收藏':'收藏'
      el.querySelector('.loved')?.remove()
      if(updated.favorite && state.layout!=='list') el.querySelector('.visual').insertAdjacentHTML('beforeend','<span class="loved">'+icon('heart',17)+'</span>')
    }
  }
}

function dialog(title,content,ok,fn,danger=false,item=null) {
  modal.innerHTML=`<form><header><h2>${esc(title)}</h2>${action('close','x','关闭')}</header>
    ${content}<small role="alert"></small>
    ${ok?`<footer><button type="button" data-do="close" class="text-btn">取消</button><button type="submit" class="primary ${danger?'danger':''}">${ok}</button></footer>`:''}</form>`
  if(item) modal.dataset.id=item.id
  else delete modal.dataset.id
  modal.querySelector('form').onsubmit=async e=>{
    e.preventDefault()
    if(!fn)return
    const submit=modal.querySelector('[type=submit]')
    submit.disabled=true
    try {
      await fn(modal.querySelector('input')?.value.trim())
      modal.close()
    } catch(error) {
      const alert=modal.querySelector('small')
      if(alert)alert.textContent=msg(error)
    } finally {submit.disabled=false}
  }
  modal.showModal()
  modal.querySelector('input')?.select()
}
function rename(item,album=false){
  const title=item?'重命名':album?'新建相册':'新建文件夹'
  dialog(title,`<input type="text" aria-label="名称" maxlength="255" placeholder="输入名称" required value="${esc(item?.name||'')}">
    ${album?'<p>相册对应一个文件夹，上传照片或视频后会出现在侧栏。</p>':''}`,item?'保存':'创建',async name=>{
      if(!name)throw Object.assign(new Error('请输入名称'),{status:400})
      if(item) await api('/api/items/'+item.id,{method:'PATCH',body:{name}})
      else {
        const created=await api('/api/folders',{method:'POST',body:{name,folder:album?'':destination()}})
        if(album){location.hash=route('album',created.path);return}
      }
      await refresh()
    })
}
function remove(item) {
  dialog('移至回收站？',`<p>“${esc(item.name)}”${item.kind==='folder'?'及其中的所有内容':''}可从回收站还原。</p>`,'移至回收站',async()=>{
    await api('/api/items/'+item.id,{method:'DELETE'})
    toast('已移至回收站')
    await refresh()
  },true)
}
function settings(){
  dialog('设备与设置',`<div class="status-info"><b>Mac mini</b>
    <p>${stats?`${bytes(stats.free)} 可用，共 ${bytes(stats.total)}<br>${stats.photos} 张照片 · ${stats.videos} 个视频 · ${stats.files} 个文件`:'存储卷离线'}</p>
    <span>${icon(location.protocol==='https:'?'shield-check':'monitor',16)}${location.protocol==='https:'?'HTTPS 加密连接':'HTTP 本地连接'}</span></div>
    ${action('scan','refresh-cw',stats?.scanning?'正在扫描':'重新扫描资料库',19,true)}
    <a class="text-btn" href="#trash" data-do="close">${icon('trash-2',19)}回收站</a>
    ${action('install','monitor-smartphone','添加到主屏幕',19,true)}
    ${action('logout','log-out','退出登录',19,true)}`)
}
function options(item) {
  dialog(item.name,`<p>/${esc(item.path)}</p>
    ${item.kind==='folder'?'':`<a class="text-btn" href="${url(item,'download')}" download>${icon('download',18)}下载原文件</a>`}
    ${item.kind==='folder'?'':action('move','folder-input','移动到',18,true)}
    ${action('rename','pencil','重命名',18,true)}
    ${action('delete','trash-2','移至回收站',18,true,'red')}`,null,null,false,item)
}
modal.addEventListener('click',e=>{if(e.target===modal && !modal.oncancel) modal.close()})

async function perform(command,item) {
  switch(command) {
    case 'reveal': {
      const input=$('.secret input')
      input.type=input.type==='password'?'text':'password'
      $('.secret button').innerHTML=icon(input.type==='password'?'eye':'eye-off',18)
      $('.secret button').title=input.type==='password'?'显示密码':'隐藏密码'
      return
    }
    case 'search':
      if(!$('#bar').classList.contains('searching')) return doSearch()
      $('#bar').classList.remove('searching')
      $('#mobile-search').innerHTML=icon('search',19)
      search.value='';return setQuery()
    case 'clear': search.value='';return setQuery()
    case 'queue': return transfers.open(destination())
    case 'pick': return transfers.pick(destination())
    case 'settings': return settings()
    case 'scan':
      modal.close()
      await api('/api/scan',{method:'POST'})
      toast('已开始扫描资料库')
      return refresh()
    case 'install': return dialog('添加到主屏幕','<p>iPhone 或 iPad 上，在 Safari 中点“分享”，选择“添加到主屏幕”。</p><p>安卓手机上，在 Chrome 菜单选择“添加到主屏幕”或“安装应用”。请使用受信任的 HTTPS 地址。</p>')
    case 'logout':
      if(progress && !confirm('上传将暂停，重新登录后需重新选择文件。确定退出？'))return
      await api('/api/logout',{method:'POST'})
      history.replaceState(null,'',location.pathname)
      return signout()
    case 'close': return modal.close()
    case 'newAlbum': return rename(null,true)
    case 'mkdir': return rename()
    case 'prev':
    case 'next': position=(position+albums.length+(command==='next'?1:-1))%albums.length;return showFeature()
    case 'more': return more()
    case 'refresh':return refresh()
    case 'dense': case 'grid': case 'list': toggleSelection(false); state.layout=command;return draw()
    case 'select': return toggleSelection()
    case 'move': return pickFolder(dialog,item,refresh)
    case 'view': {
      if(selectItem(item))return
      if(item.kind==='folder') {location.hash=route('files',item.path);return}
      const files=items.filter(i=>i.kind!=='folder')
      return openViewer({items:files,index:files.indexOf(item),onChange:update,onDelete:remove})
    }
    case 'options':return options(item)
    case 'rename':return rename(item)
    case 'delete':return remove(item)
    case 'restore':
      await api('/api/items/'+item.id+'/restore',{method:'POST'})
      toast('已还原到原文件夹')
      return refresh()
    case 'heart':return update(await api('/api/items/'+item.id,{method:'PATCH',body:{favorite:!item.favorite}}))
  }
}
document.addEventListener('click',e=>{
  const el=e.target.closest('[data-do]')
  if(!el)return
  const id=el.closest('[data-id]')?.dataset.id
  run(()=>perform(el.dataset.do,id?items.find(i=>i.id===id):null))
})
document.addEventListener('error',e=>{
  const img=e.target
  if(img.tagName!=='IMG' || !img.closest('#workspace'))return
  if(img.closest('#feature')) {$('#feature').hidden=true;return}
  const fallback=document.createElement('span')
  fallback.className='glyph failed'
  fallback.innerHTML=icon('image-off')
  img.replaceWith(fallback)
},true)
const drop=$('#dropzone')
window.addEventListener('dragover',e=>{
  if(!signedIn || !e.dataTransfer.types.includes('Files'))return
  e.preventDefault()
  if(!$('dialog[open]'))drop.hidden=false
})
window.addEventListener('dragleave',e=>{if(!e.relatedTarget)drop.hidden=true})
window.addEventListener('drop',e=>{
  e.preventDefault()
  drop.hidden=true
  if(signedIn && !$('dialog[open]') && e.dataTransfer.files.length)transfers.add(e.dataTransfer.files,destination())
})
window.addEventListener('beforeunload',e=>{if(progress){e.preventDefault();e.returnValue=true}})
api('/api/session').then(enter).catch(e=>{signout();if(e.status!==401)$('#signin small').textContent=msg(e)})
