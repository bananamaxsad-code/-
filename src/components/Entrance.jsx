import { useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ArrowRight } from 'lucide-react'
import { siteConfig } from '../data/siteConfig'
import { foldDisk } from '../entranceFragments'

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
  const [portrait] = useState(() => matchMedia('(max-aspect-ratio: 4/5)').matches)
  const [useShader] = useState(
    () =>
      matchMedia('(min-width: 900px) and (hover: hover) and (pointer: fine)').matches &&
      !navigator.connection?.saveData,
  )
  const poster = portrait ? entrance.portraitPoster : entrance.poster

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
    document.body.style.setProperty('--flight', entrance.duration + 'ms')
    document.body.classList.add('entering')
    page.inert = true
    stage.addEventListener('animationend', onEnd)
    events.forEach((name) => window.addEventListener(name, finish, { passive: true }))
    motion.addEventListener('change', finish)

    let stopped = false
    let frame
    let scene
    let clearFragments
    // При медленной загрузке сразу открываем страницу.
    let timeout = setTimeout(finish, 450)
    const image = new Image()
    image.src = poster
    image
      .decode()
      .then(() => {
        if (stopped) return
        clearTimeout(timeout)
        const start = performance.now()
        clearFragments = foldDisk(fragments.current, portrait, entrance.duration)
        stage.classList.add('ready')
        timeout = setTimeout(finish, entrance.duration + 180)
        if (useShader) animateDisk(start).catch(() => canvas.current?.classList.remove('lit'))
      })
      .catch(() => {
        if (!stopped) finish()
      })

    // На большом экране шейдер добавляет движение в начальный кадр.
    // К моменту разделения кольца остаются только текстуры.
    async function animateDisk(start) {
      const surface = canvas.current
      const { createBlackHole } = await import('../blackHole')
      if (stopped || performance.now() - start > entrance.duration * 0.1) return
      const gl = surface.getContext('webgl2', { alpha: false, failIfMajorPerformanceCaveat: true })
      if (!gl) return
      scene = createBlackHole(surface, gl)
      const scale = Math.min(devicePixelRatio, Math.sqrt(950000 / (innerWidth * innerHeight)))
      scene.resize(innerWidth * scale, innerHeight * scale)
      const ready = performance.now()
      function paint(now) {
        const elapsed = now - ready
        scene.draw(elapsed / 1000)
        if (now - start < entrance.duration * 0.25) frame = requestAnimationFrame(paint)
      }
      paint(ready)
      surface.classList.add('lit')
    }
    return () => {
      stopped = true
      cancelAnimationFrame(frame)
      clearTimeout(timeout)
      scene?.dispose()
      clearFragments?.()
      page.inert = false
      document.body.classList.remove('entering')
      document.body.style.removeProperty('--flight')
      stage.removeEventListener('animationend', onEnd)
      events.forEach((name) => window.removeEventListener(name, finish))
      motion.removeEventListener('change', finish)
    }
  }, [visible, portrait, poster, useShader])

  if (!visible) return null
  return createPortal(
    <>
      <div
        ref={space}
        className={portrait ? 'space is-portrait' : 'space'}
        aria-hidden="true"
        inert=""
        style={{ '--disk-image': `url(${poster})` }}
      >
        <div ref={fragments} className="fragment-field" />
        {useShader && (
          <div className="accretion">
            <canvas ref={canvas} />
          </div>
        )}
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
