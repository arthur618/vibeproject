import { api, bytes, icon } from './ui.js'

const CHUNK = 4 * 1024 * 1024
const PARALLEL = 3

// The same file can be selected again after a reload. Sample the content as
// well as the metadata (phones often reuse filenames). This is a lookup key,
// not a security boundary. It also works on LAN HTTP without SubtleCrypto.
async function resumeKey(file, folder) {
  const sampleSize = 65536
  const metadata = JSON.stringify([folder, file.name, file.size, file.lastModified])
  const parts = [new TextEncoder().encode(metadata)]
  for (const offset of new Set([0, Math.floor(file.size / 2), Math.max(0, file.size - sampleSize)])) {
    parts.push(new Uint8Array(await file.slice(offset, offset + sampleSize).arrayBuffer()))
  }
  return 'v1-' + parts.map(data => {
    let h = 2166136261
    for (const byte of data) h = Math.imul(h ^ byte, 16777619)
    return (h >>> 0).toString(16).padStart(8, '0')
  }).join('-')
}

// A sample only locates a candidate. Compare every already-stored block
// before joining a new File handle to an interrupted or completed transfer.
async function verifyPrefix(file, session, signal, progress) {
  if (!crypto.subtle) throw Object.assign(new Error('请使用 HTTPS 核验续传文件'), {status:400})
  for (let start=0; start<session.offset; start+=16*CHUNK) {
    const end=Math.min(start+16*CHUNK,session.offset)
    const path='/api/uploads/'+encodeURIComponent(session.id)+'/digests?start='+start+'&end='+end
    const hashes=await api(path,{signal})
    for(let pos=start;pos<end;pos+=CHUNK){
      if(signal.aborted) throw new DOMException('已暂停','AbortError')
      const part=await file.slice(pos,Math.min(end,pos+CHUNK)).arrayBuffer()
      const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',part))
      const hex=Array.from(digest,n=>n.toString(16).padStart(2,'0')).join('')
      if(hashes[(pos-start)/CHUNK]!==hex) return hex
      progress(pos+part.byteLength)
    }
  }
  return null
}

// XHR exposes upload progress within a chunk. The offset returned by the
// server is authoritative. After a dropped connection, negotiate it again.
function putChunk(id, start, blob, signal, progress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('PUT', '/api/uploads/' + encodeURIComponent(id) + '?offset=' + start)
    xhr.setRequestHeader('X-Tynas', '1')
    xhr.setRequestHeader('Content-Type', 'application/octet-stream')
    xhr.responseType = 'json'
    xhr.timeout = 120000
    xhr.upload.onprogress = event => progress(Math.min(event.loaded, blob.size))
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) return resolve(xhr.response?.offset)
      if (xhr.status === 401) window.dispatchEvent(new Event('signedout'))
      const detail = xhr.response?.detail
      reject(Object.assign(new Error(typeof detail === 'string' ? detail : '上传中断'), {status: xhr.status}))
    }
    xhr.onerror = xhr.ontimeout = () => reject(new Error('网络连接中断'))
    xhr.onabort = () => reject(new DOMException('已暂停', 'AbortError'))
    const abort = () => xhr.abort()
    xhr.onloadend = () => signal.removeEventListener('abort', abort)
    signal.addEventListener('abort', abort, {once: true})
    xhr.send(blob)
  })
}

function button(action, glyph, label) {
  return `<button type="button" data-queue="${action}" title="${label}" aria-label="${label}">${icon(glyph, 18)}</button>`
}

export function createTransfers({onChange, onProgress}) {
  const panel = document.createElement('dialog')
  panel.className = 'tn-queue'
  panel.setAttribute('aria-label', '上传')
  panel.innerHTML = `
    <header><h2>上传</h2>${button('close', 'x', '关闭面板，后台继续上传')}</header>
    <div class="tn-destination">${icon('folder', 17)}<span></span></div>
    <div class="tn-pickers">
      <button data-queue="media">${icon('image')}照片与视频</button>
      <button data-queue="files">${icon('plus')}选择文件</button>
    </div>
    <input type="file" multiple accept="image/*,video/*" hidden>
    <input type="file" multiple hidden>
    <section class="tn-summary" hidden>
      <div><strong role="status"></strong><span></span></div>
      <progress max="100" value="0" aria-label="总进度"></progress>
    </section>
    <ul aria-label="上传列表"></ul>
    <footer>
      <p>请保持页面打开，中断后重选原文件即可续传。</p>
      <div class="tn-batch">
        <button data-queue="pause" hidden>全部暂停</button>
        <button data-queue="resume" hidden>继续全部</button>
        <button data-queue="retry" hidden>重试失败项</button>
        <button data-queue="clear" hidden>清除已完成</button>
      </div>
    </footer>`
  document.body.append(panel)
  const find = selector => panel.querySelector(selector)
  const action = name => find('[data-queue="' + name + '"]')
  const [mediaInput, anyInput] = panel.querySelectorAll('input')
  const summary = find('.tn-summary')
  const list = find('ul')
  const jobs = new Set()
  const byKey = new Map()
  const byRow = new WeakMap()
  let currentFolder = ''
  let busy = 0
  let outstanding = 0
  let frame = 0

  function setFolder(folder) {
    if (folder === currentFolder) return
    currentFolder = folder
    for (const job of jobs) drawRow(job)
  }

  function open(folder = currentFolder) {
    setFolder(folder)
    const target = find('.tn-destination span')
    target.textContent = '上传至 ' + (folder ? '/' + folder : '根目录')
    target.title = target.textContent
    if (!panel.open) panel.showModal()
    render()
  }

  function pick(folder = '') {
    setFolder(folder)
    // Keeping "capture" unset allows multi-select from iOS and Android galleries.
    if (matchMedia('(pointer: coarse), (max-width: 700px)').matches) open(folder)
    else anyInput.click()
  }

  for (const picker of [mediaInput, anyInput]) {
    picker.onchange = () => {
      const files = Array.from(picker.files)
      picker.value = ''
      add(files, currentFolder)
    }
  }

  function add(files, folder = '') {
    for (const old of jobs) if (old.state === 'done') remove(old)
    setFolder(folder)
    const rows = document.createDocumentFragment()
    for (const file of files) {
      const row = document.createElement('li')
      const type = file.type.startsWith('image/') ? 'image' : file.type.startsWith('video/') ? 'video' : 'file'
      row.innerHTML = `<div class="tn-filetype">${icon(type, 21)}</div>
        <div class="tn-job"><b></b><small></small><progress value="0" max="100"></progress></div>
        <div class="tn-row-actions"></div>`
      const title = row.querySelector('b')
      title.textContent = file.name
      title.title = '/' + (folder ? folder + '/' : '') + file.name
      const meter = row.querySelector('progress')
      meter.setAttribute('aria-label', file.name)
      const job = {file, folder, size: file.size, state: 'waiting', sent: 0, row, meter,
        status: row.querySelector('small'), controls: row.lastElementChild}
      jobs.add(job)
      byRow.set(row, job)
      drawRow(job)
      rows.append(row)
    }
    list.append(rows)
    open(folder)
    schedule()
  }

  function drawRow(job) {
    const {state, row, status, controls, meter, size, sent} = job
    const percent = Math.min(99, Math.floor(100 * sent / (size || 1)))
    const labels = {verifying:'核验原文件 '+percent+'%', waiting:'等待中', sending:percent + '%', paused:'已暂停', done:'已上传',
      saving:'正在保存', error:job.error, retrying:'上传中断，即将重试'}
    const location = job.folder === currentFolder ? '' : ' · /' + job.folder
    status.textContent = labels[state] + ' · ' + bytes(size) + location
    meter.value = state === 'done' ? 100 : percent
    if (row.dataset.state === state) return
    row.dataset.state = state
    if (state === 'done') controls.innerHTML = icon('circle-check', 21)
    else if (state === 'saving') controls.innerHTML = ''
    else {
      const primary = state === 'paused' ? button('continue', 'play', '继续上传')
        : state === 'error' ? button('again', 'rotate-cw', '重试')
        : button('stop', 'pause', '暂停上传')
      controls.innerHTML = primary + button('cancel', 'x', '取消上传')
    }
  }

  function render() {
    let count = 0, done = 0, failed = 0, paused = 0, total = 0, sent = 0, canPause = false
    for (const job of jobs) {
      count++
      if (job.state === 'done') done++
      else if (job.state === 'error') failed++
      else if (job.state === 'paused') paused++
      else if (job.state !== 'saving') canPause = true
      total += job.size
      sent += job.sent
    }
    if (count - done !== outstanding) {
      outstanding = count - done
      onProgress(outstanding)
    }
    summary.hidden = list.hidden = !count
    find('footer p').hidden = count > 0 && done === count
    const subtitle = failed ? ` · ${failed} 个失败` : paused ? ` · ${paused} 个暂停` : ''
    const text = done === count ? `已上传 ${done} 个文件` : `已完成 ${done} / ${count}` + subtitle
    const title = find('.tn-summary strong')
    if (title.textContent !== text) title.textContent = text
    find('.tn-summary span').textContent = bytes(sent) + ' / ' + bytes(total)
    find('.tn-summary progress').value = count === done ? 100 : 100 * sent / (total || 1)
    action('pause').hidden = !canPause
    action('resume').hidden = !paused
    action('retry').hidden = !failed
    action('clear').hidden = !done
  }

  function update(job, state, sent = job.sent) {
    job.state = state
    job.sent = sent
    drawRow(job)
    if (!frame) frame = requestAnimationFrame(() => { frame = 0; render() })
  }

  async function transfer(job, signal) {
    const {file, folder} = job
    job.key ??= await resumeKey(file, folder)
    if (signal.aborted) return
    // Re-selecting a pending file should never create two writers to the
    // same upload. A fresh File handle can also recover a read error.
    const previous = byKey.get(job.key)
    if (previous && previous !== job && previous.state!=='done') {
      // Two selections with matching metadata and samples can still differ.
      // Keep both originals when that happens, even in a single batch.
      const existing=previous.file
      for (let pos=0; pos<file.size; pos+=CHUNK) {
        if (signal.aborted) return
        const [a,b]=await Promise.all([file,existing].map(f=>f.slice(pos,pos+CHUNK).arrayBuffer()))
        const left=new Uint8Array(a), right=new Uint8Array(b)
        for(let i=0;i<left.length;i++) {
          if(left[i]!==right[i]) {
            job.key+='-'+(pos+i)+'-'+left[i]
            return transfer(job,signal)
          }
        }
      }
      if(signal.aborted)return
      if (['error','paused'].includes(previous.state)) {
        previous.file = file
        previous.attempt = 0
        update(previous, 'waiting')
      }
      remove(job)
      render()
      return
    }
    byKey.set(job.key, job)
    const body = {folder, name:file.name, size:file.size, modified:Math.floor(file.lastModified / 1000), key:job.key}
    let session
    for(let attempt=0;attempt<4;attempt++){
      session = await api('/api/uploads', {method:'POST', body, signal})
      if (signal.aborted) return
      if (!Number.isSafeInteger(session.offset) || session.offset < 0 || session.offset > file.size) throw new Error('服务器返回的进度无效')
      if (!session.offset || (job.id===session.id && job.confirmed===session.offset && job.handle===file)) break
      const mismatch=await verifyPrefix(file,session,signal,n=>update(job,'verifying',n))
      if(signal.aborted) return
      if (!mismatch) break
      if (attempt===3) throw Object.assign(new Error('文件内容不同，请更名后重试'), {status:400})
      body.key=job.key+'-'+mismatch
    }
    job.id = session.id
    job.handle = file
    let offset = job.confirmed = session.offset
    update(job, 'sending', offset)
    while (offset < file.size) {
      const part = file.slice(offset, offset + CHUNK)
      const next = await putChunk(job.id, offset, part, signal, n => update(job, 'sending', offset + n))
      if (signal.aborted) return
      if (next !== offset + part.size) throw new Error('未确认上传进度')
      job.attempt = 0
      offset = job.confirmed = next
      update(job, 'sending', offset)
    }
    update(job, 'saving')
    const item = await api('/api/uploads/' + encodeURIComponent(job.id) + '/finish', {method:'POST', signal})
    if (signal.aborted) return
    job.handle = job.file = null
    const title = job.row.querySelector('b')
    title.textContent = item.name
    title.title = '/' + item.path
    update(job, 'done', job.size)
    onChange()
  }

  function schedule() {
    for (const job of jobs) {
      if (busy >= PARALLEL) break
      if (job.state !== 'waiting' || job.controller) continue
      const controller = new AbortController()
      job.controller = controller
      busy++
      update(job, 'sending')
      transfer(job, controller.signal).catch(error => {
        if (controller.signal.aborted || job.state === 'done') return
        const temporary = !error.status || [408, 409, 429].includes(error.status) || error.status >= 500
        if (temporary && (job.attempt || 0) < 3) {
          job.attempt = (job.attempt || 0) + 1
          update(job, 'retrying')
          job.timer = setTimeout(() => {
            update(job, 'waiting')
            schedule()
          }, 1000 * 2 ** (job.attempt - 1))
        } else {
          job.error = error instanceof TypeError ? '网络连接失败，请稍后重试' : error.message || '上传失败'
          update(job, 'error')
        }
      }).finally(() => {
        job.controller = null
        busy--
        schedule()
      })
    }
  }

  function remove(job) {
    clearTimeout(job.timer)
    job.controller?.abort()
    if (byKey.get(job.key) === job) byKey.delete(job.key)
    jobs.delete(job)
    job.row.remove()
  }

  panel.onclick = event => {
    const control = event.target.closest('button')
    if (!control) {
      if (event.target === panel) {
        const box = panel.getBoundingClientRect()
        if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) panel.close()
      }
      return
    }
    const command = control.dataset.queue
    if (command === 'close') return panel.close()
    if (command === 'files') return anyInput.click()
    if (command === 'media') return mediaInput.click()
    const single = byRow.get(control.closest('li'))
    for (const job of single ? [single] : jobs) {
      if (command === 'cancel') {
        remove(job)
        if (job.id) api('/api/uploads/' + encodeURIComponent(job.id), {method:'DELETE'}).catch(() => {})
      } else if (command === 'clear' && job.state === 'done') remove(job)
      else if ((command === 'pause' || command === 'stop') && ['waiting','sending','verifying','retrying'].includes(job.state)) {
        clearTimeout(job.timer)
        job.controller?.abort()
        update(job, 'paused')
      } else if ((['resume','continue'].includes(command) && job.state === 'paused') ||
                 (['retry','again'].includes(command) && job.state === 'error')) {
        job.attempt = 0
        update(job, 'waiting')
      }
    }
    render()
    schedule()
  }

  function clear() {
    panel.close()
    for (const job of jobs) remove(job)
    currentFolder = ''
    render()
  }
  return {pick, add, open, clear}
}
