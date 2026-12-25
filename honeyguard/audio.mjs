// One user gesture unlocks the audio context. All sounds are local recordings.
const gains = {
  click: 0.42,
  build: 0.68,
  coin: 0.48,
  arrow: 0.32,
  cannon: 0.35,
  magic: 0.22,
  spell: 0.7,
  leak: 0.58,
  wave: 0.65,
  win: 0.93,
  lose: 0.7,
}
const delays = { arrow: 90, magic: 185, coin: 145, cannon: 120 }
const buffers = {},
  last = {}
let ctx
const music = new Audio('assets/audio/music.mp3')
music.loop = true
music.preload = 'none'
music.volume = 0.14
export const audio = {
  effects: true,
  music: false,
  activate() {
    if (!ctx && window.AudioContext) {
      ctx = new AudioContext()
      for (const id in gains) {
        fetch('assets/audio/' + id + '.mp3')
          .then((r) => r.arrayBuffer())
          .then((data) => ctx.decodeAudioData(data))
          .then((sound) => (buffers[id] = sound))
          .catch(() => {})
      }
    }
    if (ctx?.state === 'suspended') ctx.resume().catch(() => {})
    if (this.music && music.paused && !document.hidden) music.play().catch(() => {})
    if (!this.music || document.hidden) music.pause()
  },
  play(id) {
    const now = performance.now()
    if (!this.effects || !buffers[id] || document.hidden || now - last[id] < (delays[id] || 45)) return
    last[id] = now
    const src = ctx.createBufferSource(),
      volume = ctx.createGain()
    src.buffer = buffers[id]
    volume.gain.value = gains[id]
    src.connect(volume).connect(ctx.destination)
    src.start()
  },
  duck(value) {
    music.volume = value ? 0.046 : 0.14
  },
}
