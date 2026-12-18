import { useEffect, useRef } from 'react'
import { edgePath, heroPaths, watchThreads } from '../threadMotion'

// Облегчённая версия тех же траекторий для устройств без WebGL.
function samplePath(points, segments) {
  return Array.from({ length: segments + 1 }, (_, step) => {
    const position = (step / segments) * (points.length - 1)
    const index = Math.min(points.length - 2, Math.floor(position))
    const [a, b, c, d] = [-1, 0, 1, 2].map(
      (offset) => points[Math.max(0, Math.min(points.length - 1, index + offset))],
    )
    const t = position - index
    return b.map((coordinate, axis) => {
      const start = (c[axis] - a[axis]) * 0.5
      const end = (d[axis] - coordinate) * 0.5
      const delta = c[axis] - coordinate
      return (
        coordinate + t * (start + t * (3 * delta - 2 * start - end + t * (start + end - 2 * delta)))
      )
    })
  })
}

function simpleThread(canvas) {
  const ctx = canvas.getContext('2d')
  const segments = 128
  let width, height, strands
  const line = new Float32Array((segments + 1) * 2)

  function resize(box, local = false) {
    width = box.width
    height = box.height
    // В колонке оставляем заголовку и кнопкам спокойный фон.
    const showcase = width < 768 ? document.querySelector('.showcase').getBoundingClientRect() : null
    const heroTop = showcase
      ? showcase.top - (local ? canvas.parentElement.getBoundingClientRect().top : -scrollY)
      : box.heroTop
    const heroHeight = showcase?.height ?? box.heroHeight
    const ratio = Math.min(1.5, devicePixelRatio, Math.sqrt(760000 / (width * height)))
    canvas.width = Math.round(width * ratio)
    canvas.height = Math.round(height * ratio)
    ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0)
    strands = heroPaths.map((path, index) => ({
      rest: samplePath(
        path.map(([x, y]) => [x * width, heroTop + y * heroHeight]),
        segments,
      ),
      edge: samplePath(
        edgePath.map(([x, y]) => [(index ? 1 - x : x) * width, y * height]),
        segments,
      ),
      thickness: Math.min(23, Math.max(6, width * 0.012)) * (index ? 0.7 : 1),
    }))
  }

  function inks(page, regions, tracking = false) {
    const base = ctx.createLinearGradient(0, 0, 0, height)
    const highlight = ctx.createLinearGradient(0, 0, 0, height)
    const lightBase = 'rgba(24,24,24,' + (tracking ? 0.43 : page * 0.32) + ')'
    const lightHighlight = 'rgba(120,120,125,' + (tracking ? 0.28 : page * 0.22) + ')'
    let end = 0
    if (!regions) {
      base.addColorStop(0, '#28282b')
      highlight.addColorStop(0, '#69696d')
    } else {
      base.addColorStop(0, lightBase)
      highlight.addColorStop(0, lightHighlight)
      for (const section of regions) {
        const { top, bottom } = section.getBoundingClientRect()
        if (bottom <= end || top >= height) continue
        const from = Math.max(end, top) / height
        end = Math.min(height, bottom)
        for (const [ink, dark, light] of [
          [base, '#28282b', lightBase],
          [highlight, '#69696d', lightHighlight],
        ]) {
          ink.addColorStop(from, light)
          ink.addColorStop(from, dark)
          ink.addColorStop(end / height, dark)
          ink.addColorStop(end / height, light)
        }
      }
    }
    return [base, highlight]
  }

  function draw(shift, page, regions, trail) {
    const palette = inks(page, regions)
    ctx.clearRect(0, 0, width, height)
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    for (const [index, { rest, edge, thickness }] of strands.entries()) {
      const following = !index && trail
      const stroke = thickness * (following ? 1.3 : 1) * (1 - 0.32 * page)
      if (!following) {
        for (let i = 0; i <= segments; i++) {
          const [rx, ry] = rest[i]
          const [ex, ey] = edge[i]
          line[2 * i] =
            rx * (1 - page) +
            (ex + width * 0.043 * Math.sin(shift * 0.003 + index * 3 + (i / segments) * 4)) * page
          line[2 * i + 1] = (ry - shift) * (1 - page) + ey * page
        }
      }
      const path = following || line
      const [base, highlight] = following ? inks(page, regions, true) : palette
      ctx.beginPath()
      for (let i = 0; i < path.length; i += 2) ctx.lineTo(path[i], path[i + 1])
      ctx.lineWidth = stroke
      ctx.setLineDash([])
      ctx.strokeStyle = base
      ctx.stroke()
      ctx.lineWidth = stroke * 0.38
      ctx.setLineDash([stroke * 1.15, stroke * 0.48])
      ctx.strokeStyle = highlight
      ctx.stroke()
    }
  }
  return { resize, draw }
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
      let canvas = document.createElement('canvas')
      if (light.matches) {
        const hero = document.querySelector('.hero')
        canvas.className = 'hero-thread'
        canvas.setAttribute('aria-hidden', 'true')
        hero.prepend(canvas)
        const surface = simpleThread(canvas)
        const measure = () => {
          if (document.body.classList.contains('entering')) return
          surface.resize(
            {
              width: hero.clientWidth,
              height: hero.clientHeight,
              heroTop: 0,
              heroHeight: hero.clientHeight,
            },
            true,
          )
          surface.draw(0, 0)
        }
        const observer = new ResizeObserver(measure)
        observer.observe(hero)
        observer.observe(hero.querySelector('.showcase'))
        const entrance = new MutationObserver(() => {
          if (document.body.classList.contains('entering')) return
          entrance.disconnect()
          requestAnimationFrame(measure)
        })
        if (document.body.classList.contains('entering')) {
          entrance.observe(document.body, { attributes: true, attributeFilter: ['class'] })
        }
        cleanup = () => {
          observer.disconnect()
          entrance.disconnect()
          canvas.remove()
        }
        return
      }
      let renderer
      if (!reduced.matches) {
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
      cleanup = watchThreads(container, renderer ?? simpleThread(canvas), reduced.matches)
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
