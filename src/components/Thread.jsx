import { useEffect, useRef } from 'react'
import { followPointer, pullStrand } from '../threadMotion'

// Облегчённый рендер без WebGL. Без движения мыши обновляем только при
// прокрутке и изменении размеров. Касания оставляем для прокрутки страницы.
function simpleThread(canvas, reduced) {
  const ctx = canvas.getContext('2d')
  const hero = document.querySelector('.hero')
  const rings = 128
  const line = new Float32Array((rings + 1) * 4)
  const pointer = reduced ? null : followPointer(schedule)
  let frame

  function draw(now) {
    frame = null
    const w = canvas.clientWidth
    const h = canvas.clientHeight
    const ratio = Math.min(2, devicePixelRatio)
    if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
      canvas.width = Math.round(w * ratio)
      canvas.height = Math.round(h * ratio)
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    }
    ctx.clearRect(0, 0, w, h)
    const bottom = hero.offsetTop + hero.offsetHeight - scrollY
    const drift = reduced ? 0 : Math.sin(scrollY / 240) * 25
    const pin = pointer?.update(now)
    for (let i = 0; i <= rings; i++) {
      const t = i / rings
      const u = 1 - t
      if (bottom > 0) {
        line[i * 4] = (1.16 * t - 0.08) * w
        line[i * 4 + 1] =
          bottom - 42 - 264 * u * u * t + 90 * u * t * t - 212 * t * t * t + drift * Math.cos(6 * t)
      } else {
        line[i * 4] = 8 * u * u * u - 162 * u * u * t + 3 * (52 + drift) * t * t * u - 25 * t * t * t
        line[i * 4 + 1] = h * (1.15 - t * 1.3)
      }
    }
    if (pin) pullStrand(line, pin, bottom > 0 ? (pin.x / w + 0.08) / 1.16 : (1.15 - pin.y / h) / 1.3)
    // Сдвиг штрихов по нормали создаёт диагональную скрутку без шейдеров.
    const thickness = w < 768 ? 7 : 13
    ctx.lineJoin = 'round'
    ctx.lineWidth = thickness
    ctx.setLineDash([])
    ctx.beginPath()
    for (let i = 0; i <= rings; i++) ctx.lineTo(line[4 * i], line[4 * i + 1])
    ctx.strokeStyle = bottom > 0 ? '#141416' : '#0009'
    ctx.stroke()
    ctx.lineWidth = thickness * 0.17
    ctx.setLineDash([thickness * 1.28, thickness * 0.54])
    for (let j = -3; j <= 3; j++) {
      const offset = thickness * 0.135 * j
      ctx.beginPath()
      for (let i = 0; i <= rings; i++) {
        const a = 4 * Math.max(0, i - 1)
        const b = 4 * Math.min(rings, i + 1)
        const dx = line[b] - line[a]
        const dy = line[b + 1] - line[a + 1]
        const scale = offset / (Math.hypot(dx, dy) || 1)
        ctx.lineTo(line[4 * i] - dy * scale, line[4 * i + 1] + dx * scale)
      }
      ctx.lineDashOffset = -offset * 1.65
      ctx.strokeStyle = 'rgba(116,119,124,' + (0.12 + 0.64 * Math.exp(-0.4 * (j + 1) ** 2)) + ')'
      ctx.stroke()
    }
  }
  function schedule() {
    frame ??= requestAnimationFrame(draw)
  }
  const observer = new ResizeObserver(schedule)
  observer.observe(canvas)
  observer.observe(hero)
  window.addEventListener('scroll', schedule, { passive: true })
  return () => {
    observer.disconnect()
    pointer?.dispose()
    window.removeEventListener('scroll', schedule)
    cancelAnimationFrame(frame)
  }
}

export default function Thread() {
  const ref = useRef(null)
  useEffect(() => {
    const canvas = ref.current
    const light = matchMedia('(max-width: 767px)')
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    let cleanup,
      version = 0
    async function init() {
      const id = ++version
      cleanup?.()
      let surface = document.createElement('canvas')
      canvas.replaceChildren(surface)
      if (!light.matches && !reduced.matches) {
        const gl = surface.getContext('webgl2', {
          alpha: true,
          antialias: true,
          powerPreference: 'low-power',
        })
        if (gl) {
          try {
            const { weave } = await import('../weave')
            if (id !== version) return
            cleanup = weave(surface, gl)
            return
          } catch {
            if (id !== version) return
            // Сбой загрузки графического модуля не должен мешать работе сайта.
            surface = document.createElement('canvas')
            canvas.replaceChildren(surface)
          }
        }
      }
      cleanup = simpleThread(surface, reduced.matches)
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
