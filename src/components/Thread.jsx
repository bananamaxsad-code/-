import { useEffect, useRef } from 'react'
import { trackThread } from '../threadMotion'

// Светло-серая кромка отделяет белые волокна от светлого фона.
function simpleThread(canvas) {
  const ctx = canvas.getContext('2d')
  const segments = 96
  let width, height, thickness
  function resize(w, h) {
    width = w
    height = h
    thickness = w < 768 ? 7 : 10
    const ratio = Math.min(1.5, devicePixelRatio, Math.sqrt(760000 / (w * h)))
    canvas.width = Math.round(w * ratio)
    canvas.height = Math.round(h * ratio)
    ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0)
  }

  function draw(line, regions, scroll, active) {
    const ink = ctx.createLinearGradient(0, 0, 0, height)
    let end = 0
    for (const section of regions) {
      const { top, bottom } = section.getBoundingClientRect()
      if (bottom <= end || top >= height) continue
      const from = Math.max(end, top) / height
      end = Math.min(height, bottom)
      ink.addColorStop(from, '#8b8b8b')
      ink.addColorStop(from, '#c2c2c2')
      ink.addColorStop(end / height, '#c2c2c2')
      ink.addColorStop(end / height, '#8b8b8b')
    }
    ctx.clearRect(0, 0, width, height)
    ctx.beginPath()
    for (let i = 0; i <= segments; i++) ctx.lineTo(line[i * 4], line[i * 4 + 1])
    ctx.globalAlpha = active ? 0.96 : 0.82
    ctx.strokeStyle = ink
    ctx.lineWidth = thickness
    ctx.setLineDash([])
    ctx.stroke()
    ctx.lineWidth = thickness * 0.76
    ctx.strokeStyle = '#f5f4f0'
    ctx.stroke()
    ctx.lineDashOffset = scroll * 0.24
    ctx.setLineDash([thickness * 0.63, thickness * 0.73])
    ctx.lineWidth = thickness * 0.78
    ctx.strokeStyle = '#b8b8b5'
    ctx.stroke()
    ctx.lineDashOffset += thickness * 0.18
    ctx.lineWidth = thickness * 0.56
    ctx.strokeStyle = '#ffffff'
    ctx.stroke()
  }
  return { segments, resize, draw }
}

export default function Thread() {
  const ref = useRef(null)
  useEffect(() => {
    const container = ref.current
    const light = matchMedia('(max-width: 767px), (pointer: coarse)')
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    let cleanup,
      version = 0
    async function init() {
      const id = ++version
      cleanup?.()
      cleanup = undefined
      container.replaceChildren()
      if (reduced.matches) return
      let canvas = document.createElement('canvas')
      let renderer
      if (!light.matches) {
        try {
          const { weave } = await import('../weave')
          if (id !== version) return
          const gl = canvas.getContext('webgl2', {
            alpha: true,
            antialias: true,
            powerPreference: 'low-power',
          })
          if (gl) renderer = weave(canvas, gl)
        } catch {
          if (id !== version) return
          canvas = document.createElement('canvas')
        }
      }
      container.append(canvas)
      cleanup = trackThread(container, renderer ?? simpleThread(canvas))
    }
    init()
    light.addEventListener('change', init)
    reduced.addEventListener('change', init)
    return () => {
      version++
      cleanup?.()
      light.removeEventListener('change', init)
      reduced.removeEventListener('change', init)
    }
  }, [])
  return <div ref={ref} className="thread" aria-hidden />
}
