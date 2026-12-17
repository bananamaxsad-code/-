import { useEffect, useRef } from 'react'

// На телефоне и при отключённом WebGL сохраняем лёгкий изгиб при прокрутке.
function simpleThread(canvas, reduced) {
  const ctx = canvas.getContext('2d')
  const hero = document.querySelector('.hero')
  let frame
  function draw() {
    const w = (canvas.width = innerWidth),
      h = (canvas.height = innerHeight)
    const box = hero.getBoundingClientRect()
    const offset = reduced ? 0 : Math.sin(scrollY / 240) * 25
    ctx.beginPath()
    if (box.bottom > 0) {
      const base = box.bottom - 42
      ctx.moveTo(-20, base + offset)
      ctx.bezierCurveTo(w * 0.22, base - 88 - offset, w * 0.65, base + 30, w + 40, base - 212 + offset)
    } else {
      ctx.moveTo(-25, -10)
      ctx.bezierCurveTo(52 + offset, h * 0.33, -54, h * 0.56, 8, h + 12)
    }
    ctx.lineWidth = w < 760 ? 6 : 11
    ctx.strokeStyle = box.bottom > 0 ? '#393939' : '#0009'
    ctx.stroke()
    ctx.setLineDash([2, 4])
    ctx.lineWidth -= 2
    ctx.strokeStyle = box.bottom > 0 ? '#171717' : '#0006'
    ctx.stroke()
  }
  function schedule() {
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(draw)
  }
  draw()
  window.addEventListener('scroll', schedule, { passive: true })
  window.addEventListener('resize', schedule)
  return () => {
    window.removeEventListener('scroll', schedule)
    window.removeEventListener('resize', schedule)
    cancelAnimationFrame(frame)
  }
}

export default function Thread() {
  const ref = useRef(null)
  useEffect(() => {
    const canvas = ref.current
    const light = matchMedia('(max-width: 760px), (prefers-reduced-motion: reduce)')
    let cleanup,
      version = 0
    async function init() {
      const id = ++version
      cleanup?.()
      const surface = document.createElement('canvas')
      canvas.replaceChildren(surface)
      if (!light.matches) {
        const { weave } = await import('../weave')
        if (id !== version) return
        const gl = surface.getContext('webgl2', {
          alpha: true,
          antialias: true,
          powerPreference: 'low-power',
        })
        if (gl) {
          cleanup = weave(surface, gl)
          return
        }
      }
      cleanup = simpleThread(surface, matchMedia('(prefers-reduced-motion: reduce)').matches)
    }
    init()
    light.addEventListener('change', init)
    return () => {
      version++
      cleanup?.()
      light.removeEventListener('change', init)
    }
  }, [])
  return <div ref={ref} className="thread" aria-hidden />
}
