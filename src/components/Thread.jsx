import { useEffect, useRef } from 'react'
import { followPointer, curlThread } from '../threadMotion'

// На телефоне перерисовываем только квадрат вокруг пальца, пока видна нить.
function simpleThread(canvas) {
  const ctx = canvas.getContext('2d')
  const segments = 96
  const line = new Float32Array((segments + 1) * 4)
  const regions = [...document.querySelectorAll('[data-dark]')]
  let frame, length, radius, half, ratio
  const pointer = followPointer(schedule)

  function measure() {
    length = Math.min(260, Math.max(135, innerWidth * 0.39))
    radius = innerWidth < 768 ? 3.5 : 5
    half = Math.ceil(length * 1.1 + radius)
    ratio = Math.min(1.6, devicePixelRatio)
    canvas.width = canvas.height = Math.ceil(half * 2 * ratio)
    canvas.style.width = canvas.style.height = half * 2 + 'px'
    schedule()
  }

  function draw(now) {
    frame = null
    const trail = pointer.update(now)
    if (!trail || document.body.classList.contains('entering')) {
      canvas.hidden = true
      return
    }
    canvas.hidden = false
    const { x, y, strength } = trail
    canvas.style.transform = `translate3d(${x - half}px, ${y - half}px, 0)`
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    ctx.clearRect(0, 0, half * 2, half * 2)
    ctx.translate(half - x, half - y)
    curlThread(line, trail, length)
    const dark = regions.some((region) => {
      const top = region.offsetTop - scrollY
      return top <= y && y <= top + region.offsetHeight
    })
    ctx.lineCap = 'round'
    ctx.strokeStyle = dark ? '#262729' : '#171718'
    // Рисуем от свободного конца к курсору, сохраняя нахлёст на петле.
    for (let i = segments; i > 0; i--) {
      const j = i * 4
      const t = i / segments
      const width = radius * Math.min(1, 0.12 + t * 8) * Math.min(1, (1 - t) * 2)
      if (!width) continue
      ctx.globalAlpha = strength * Math.min(1, (1 - t) * 4) * 0.86
      ctx.lineWidth = width * 2
      ctx.beginPath()
      ctx.moveTo(line[j], line[j + 1])
      ctx.lineTo(line[j - 4], line[j - 3])
      ctx.stroke()
    }

    // Косые блики повторяют шаг скрутки объёмной нити.
    ctx.strokeStyle = dark ? '#bcbcc1' : '#828286'
    const spacing = Math.max(2, Math.round((3.9 * radius * segments) / line.at(-1)))
    for (let i = spacing; i < segments - 1; i += spacing) {
      const j = i * 4
      const t = i / segments
      const width = radius * Math.min(1, 0.12 + t * 8) * Math.min(1, (1 - t) * 2)
      const dx = line[j + 4] - line[j - 4]
      const dy = line[j + 5] - line[j - 3]
      const size = width / (Math.hypot(dx, dy) || 1)
      ctx.globalAlpha = strength * (1 - t) * 0.6
      ctx.lineWidth = width * 0.55
      ctx.beginPath()
      ctx.moveTo(line[j] - size * (dx - dy * 0.57), line[j + 1] - size * (dy + dx * 0.57))
      ctx.lineTo(line[j] + size * (dx - dy * 0.57), line[j + 1] + size * (dy + dx * 0.57))
      ctx.stroke()
    }
  }

  function schedule() {
    frame ??= requestAnimationFrame(draw)
  }
  measure()
  window.addEventListener('resize', measure)
  return () => {
    window.removeEventListener('resize', measure)
    pointer.dispose()
    cancelAnimationFrame(frame)
  }
}

export default function Thread() {
  const ref = useRef(null)
  useEffect(() => {
    const canvas = ref.current
    const light = matchMedia('(max-width: 767px), (pointer: coarse)')
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    let cleanup,
      version = 0
    async function init() {
      const id = ++version
      cleanup?.()
      if (reduced.matches) {
        canvas.replaceChildren()
        return
      }
      let surface = document.createElement('canvas')
      canvas.replaceChildren(surface)
      if (!light.matches) {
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
      cleanup = simpleThread(surface)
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
