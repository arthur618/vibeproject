import {api, esc, icon, toast} from './ui.js'
import {action} from './library.js'

const modal = document.querySelector('#modal')
const strip = document.createElement('div')
strip.id = 'selection'
strip.hidden = true
document.querySelector('#workspace').append(strip)
let active = false
const selection = new Set()

export function toggleSelection(enabled = !active) {
  active = enabled
  document.querySelector('#content').classList.toggle('selecting',active)
  if(!active) {
    selection.clear()
    document.querySelectorAll('.picked').forEach(node=>node.classList.remove('picked'))
  }
  display()
}

export function selectItem(item) {
  if(!active) return false
  if(item.kind==='folder') {
    toast('请选择文件或照片')
    return true
  }
  if(selection.has(item.id)) selection.delete(item.id)
  else selection.add(item.id)
  display()
  return true
}

function display() {
  strip.hidden=!active
  if(!active) return
  for(const node of document.querySelectorAll('#content [data-id]')) {
    node.classList.toggle('picked',selection.has(node.dataset.id))
  }
  strip.innerHTML=`<button data-do="select">取消</button><b>已选 ${selection.size} 项</b>
    <button data-do="move" ${selection.size?'':'disabled'}>${icon('folder-input',17)}移动到</button>`
}

// Resolve a destination from the live folder tree, including empty folders.
export function pickFolder(dialog, item, refresh) {
  const ids=item?[item.id]:Array.from(selection)
  if(!ids.length)return
  let folder='', version=0, offset=0
  dialog('移动 '+ids.length+' 个文件',`
    <div class="picker-head"></div><div class="picker-list"></div>
    <p>原件将移动至所选目录。同名文件会自动添加序号。</p>`,'移到这里',async()=>{
      const target=folder
      let done=0
      const submit=modal.querySelector('[type=submit]')
      const controls=modal.querySelectorAll('button')
      for(const control of controls)control.disabled=true
      modal.oncancel=e=>e.preventDefault()
      try {
        for(const id of ids) {
          submit.textContent=(done+1)+' / '+ids.length
          await api('/api/items/'+id,{method:'PATCH',body:{folder:target}})
          selection.delete(id)
          done++
        }
        toast('已移动至 /'+target)
        toggleSelection(false)
      } catch(error) {
        modal.close()
        toast('已移动 '+done+' 项。'+error.message)
        toggleSelection(false)
      } finally {
        modal.oncancel=null
        await refresh()
      }
    })
  const head=modal.querySelector('.picker-head'), list=modal.querySelector('.picker-list')
  const submit=modal.querySelector('[type=submit]')
  async function browse(path,append=false) {
    const seq=++version
    folder=path
    submit.disabled=true
    const parent=folder.split('/').slice(0,-1).join('/')
    head.innerHTML=(folder?action('up','arrow-left','上一级'):'')+`<b>/${esc(folder)||'所有文件'}</b>`
    if(folder)head.querySelector('button').onclick=()=>browse(parent)
    if(!append) {offset=0;list.replaceChildren()}
    try {
      const result=await api('/api/items?'+new URLSearchParams({view:'folders',folder,sort:'name',offset,limit:100}))
      if(seq!==version)return
      for(const sub of result.items) {
        const row=document.createElement('button')
        row.type='button'
        row.innerHTML=icon('folder',18)+'<span>'+esc(sub.name)+'</span>'+icon('chevron-right',16)
        row.onclick=()=>browse(sub.path)
        list.append(row)
      }
      offset+=result.items.length
      if(!offset)list.innerHTML='<p>没有子文件夹</p>'
      if(offset<result.total){
        const more=document.createElement('button')
        more.type='button'
        more.textContent='加载更多'
        more.onclick=()=>{more.remove();browse(folder,true)}
        list.append(more)
      }
      submit.disabled=false
    } catch(error) {
      if(seq===version)list.textContent=error.message
    }
  }
  browse('')
}
