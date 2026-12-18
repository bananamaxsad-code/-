import { useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ArrowRight } from 'lucide-react'
import { siteConfig } from '../data/siteConfig'
import { assemblePage } from '../entranceFragments'

const { entrance, actions } = siteConfig
const reducedMotion = '(prefers-reduced-motion: reduce)'

function shouldPlay() {
  return !location.hash && scrollY === 0 && !matchMedia(reducedMotion).matches
}

export function Entrance() {
  const [visible, setVisible] = useState(shouldPlay)
  const canvas = useRef(null)
  const space = useRef(null)
  const fragments = useRef(null)
  const [poster] = useState(() =>
    matchMedia('(max-aspect-ratio: 4/5)').matches ? entrance.portraitPoster : entrance.poster,
  )

  useLayoutEffect(() => {
    if (!visible) {
      // React может создать раздел уже после того, как браузер искал якорь.
      if (location.hash && scrollY === 0) {
        document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' })
      }
      return
    }
    const motion = matchMedia(reducedMotion)
    const page = document.getElementById('root')
    const stage = space.current
    const initialWidth = innerWidth
    const initialHeight = innerHeight
    const finish = (event) => {
      // На телефоне при первой разметке возможен resize без изменения размеров.
      if (event?.type === 'resize' && initialWidth === innerWidth && initialHeight === innerHeight)
        return
      setVisible(false)
    }
    const events = ['keydown', 'wheel', 'touchmove', 'scroll', 'resize', 'pagehide']
    const onEnd = (event) => {
      if (event.animationName === 'arrival') finish()
    }
    const start = performance.now()
    const timeout = setTimeout(finish, entrance.duration + 250)
    document.body.style.setProperty('--flight', entrance.duration + 'ms')
    document.body.classList.add('entering')
    page.inert = true
    stage.addEventListener('animationend', onEnd)
    events.forEach((name) => window.addEventListener(name, finish, { passive: true }))
    motion.addEventListener('change', finish)

    const clearFragments = assemblePage(fragments.current, page, entrance.duration)

    // Первый кадр отрендерен тем же шейдером. Он же остаётся на слабых устройствах.
    let stopped = false
    let frame
    let scene
    async function animateDisk() {
      const surface = canvas.current
      if (innerWidth < 768 || navigator.connection?.saveData) return
      const { createBlackHole } = await import('../blackHole')
      if (stopped || performance.now() - start > entrance.duration * 0.4) return
      const gl = surface.getContext('webgl2', { alpha: false, failIfMajorPerformanceCaveat: true })
      if (!gl) return
      scene = createBlackHole(surface, gl)
      const scale = Math.min(devicePixelRatio, Math.sqrt(1700000 / (innerWidth * innerHeight)))
      scene.resize(innerWidth * scale, innerHeight * scale)
      const ready = performance.now()
      function paint(now) {
        const elapsed = now - ready
        scene.draw(elapsed / 1000)
        if (now - start < entrance.duration * 0.57) frame = requestAnimationFrame(paint)
      }
      paint(ready)
      surface.classList.add('lit')
    }
    animateDisk().catch(() => canvas.current?.classList.remove('lit'))

    return () => {
      stopped = true
      cancelAnimationFrame(frame)
      clearTimeout(timeout)
      scene?.dispose()
      clearFragments()
      page.inert = false
      document.body.classList.remove('entering')
      document.body.style.removeProperty('--flight')
      stage.removeEventListener('animationend', onEnd)
      events.forEach((name) => window.removeEventListener(name, finish))
      motion.removeEventListener('change', finish)
    }
  }, [visible])

  if (!visible) return null
  return createPortal(
    <>
      <div
        ref={space}
        className="space"
        aria-hidden="true"
        inert=""
        style={{ '--disk-image': `url(${poster})` }}
      >
        <div className="accretion">
          <canvas ref={canvas} />
        </div>
        <div ref={fragments} className="fragment-field" />
      </div>
      <button type="button" className="skip-flight" onClick={() => setVisible(false)}>
        <span>
          {actions.skip}
          <ArrowRight size={16} />
        </span>
      </button>
    </>,
    document.body,
  )
}
