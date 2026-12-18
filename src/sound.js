const preferenceKey = 'specnit-sound-v1'
const tracks = {
  click: ['click.mp3', 0.22],
  transition: ['menu-open.mp3', 0.32],
  close: ['menu-close.mp3', 0.09],
  success: ['confirm.mp3', 0.52],
}

function readPreference() {
  try {
    return localStorage.getItem(preferenceKey) === 'on'
  } catch {
    return false
  }
}

let enabled = readPreference()
let context, playing
let request = 0
const buffers = new Map()

export function soundsEnabled() {
  return enabled
}

export function setSoundsEnabled(value) {
  enabled = value
  try {
    localStorage.setItem(preferenceKey, value ? 'on' : 'off')
  } catch {
    // The toggle still works when browser storage is unavailable.
  }
  if (value) playSound()
  else {
    request++
    stopSound()
  }
}

function stopSound() {
  if (!playing) return
  const { source, gain } = playing
  const now = context.currentTime
  gain.gain.setTargetAtTime(0, now, 0.008)
  source.stop(now + 0.036)
  playing = undefined
}

function loadSound(file) {
  if (!buffers.has(file)) {
    buffers.set(file, fetch('/sounds/' + file)
      .then(response => {
        if (!response.ok) throw new Error('Sound unavailable')
        return response.arrayBuffer()
      })
      .then(bytes => context.decodeAudioData(bytes))
      .catch(error => {
        buffers.delete(file)
        throw error
      }))
  }
  return buffers.get(file)
}

export async function playSound(kind = 'click') {
  const Audio = window.AudioContext || window.webkitAudioContext
  if (!enabled || !Audio || document.hidden) return

  const playback = ++request
  const [file, level] = tracks[kind]
  try {
    context ??= new Audio()
    // Resume before fetching or decoding so the browser can use the click or key activation.
    const ready = context.state === 'running' ? undefined : context.resume()
    const [, buffer] = await Promise.all([ready, loadSound(file)])
    if (playback !== request || document.hidden || context.state !== 'running') return
    stopSound()
    const source = context.createBufferSource()
    const gain = context.createGain()
    source.buffer = buffer
    gain.gain.value = level
    source.connect(gain).connect(context.destination)
    playing = { source, gain }
    source.onended = () => {
      gain.disconnect()
      if (playing?.source === source) playing = undefined
    }
    source.start()
  } catch {
    // Missing audio or browser playback restrictions must never block the action.
  }
}

export function playAnchorSound(event) {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  if (event.currentTarget.hash !== location.hash) playSound('transition')
}
