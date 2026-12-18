import { useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ArrowRight } from 'lucide-react'
import { siteConfig } from '../data/siteConfig'
import { assembleHero } from '../entranceFragments'
import { playSound } from '../sound'

const { entrance, actions } = siteConfig
const reducedMotion = '(prefers-reduced-motion: reduce)'

function shouldPlay() {
  return !location.hash && scrollY === 0 && !matchMedia(reducedMotion).matches
}

export function Entrance() {
  const [visible, setVisible] = useState(shouldPlay)
  const canvas = useRef(null)
  const space = useRef(null)
  const ribbons = useRef(null)
  const [portrait] = useState(() => matchMedia('(max-aspect-ratio: 4/5)').matches)
  const [light] = useState(() => matchMedia('(max-width: 899px), (pointer: coarse)').matches)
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
      if (event.animationName === 'arrival' || event.animationName === 'light-arrival') finish()
    }
    const duration = light ? entrance.mobileDuration : entrance.duration
    document.body.style.setProperty('--flight', duration + 'ms')
    document.body.classList.add('entering')
    // Короткое появление на телефоне не блокирует элементы страницы.
    page.inert = !light
    stage.addEventListener('animationend', onEnd)
    events.forEach((name) => window.addEventListener(name, finish, { passive: true }))
    motion.addEventListener('change', finish)

    let stopped = false
    let frame, preparation
    let scene
    let stopRibbons
    // При медленной загрузке сразу открываем страницу.
    let timeout = setTimeout(finish, 450)
    const image = new Image()
    image.src = poster
    async function prepare() {
      await image.decode()
      if (stopped) return
      clearTimeout(timeout)
      if (light) {
        stage.classList.add('ready')
        timeout = setTimeout(finish, duration + 180)
        return
      }
      const glove = page.querySelector('.presentation img')
      // Текстуры измеряем после раскладки и декодирования. На медленной сети
      // сохраняем ограничение времени ожидания, чтобы сайт можно было открыть сразу.
      await Promise.race([
        Promise.allSettled([document.fonts.ready, glove.decode()]),
        new Promise((resolve) => {
          timeout = setTimeout(resolve, 360)
        }),
      ])
      if (stopped) return
      clearTimeout(timeout)
      const begin = assembleHero(ribbons.current, entrance.duration)
      preparation = requestAnimationFrame(() => {
        if (stopped) return
        const start = performance.now()
        stopRibbons = begin(start)
        stage.classList.add('ready')
        timeout = setTimeout(finish, entrance.duration + 180)
        if (useShader) animateDisk(start).catch(() => canvas.current?.classList.remove('lit'))
      })
    }
    prepare().catch(() => {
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
      cancelAnimationFrame(preparation)
      cancelAnimationFrame(frame)
      clearTimeout(timeout)
      scene?.dispose()
      stopRibbons?.()
      page.inert = false
      document.body.classList.remove('entering')
      document.body.style.removeProperty('--flight')
      stage.removeEventListener('animationend', onEnd)
      events.forEach((name) => window.removeEventListener(name, finish))
      motion.removeEventListener('change', finish)
    }
  }, [visible, portrait, poster, useShader, light])

  if (!visible) return null
  return createPortal(
    <>
      <div
        ref={space}
        className={`space${portrait ? ' is-portrait' : ''}${light ? ' space-light' : ''}`}
        aria-hidden="true"
        inert=""
        style={{ '--disk-image': `url(${poster})` }}
      >
        <div className="accretion">{useShader && <canvas ref={canvas} />}</div>
        {!light && <canvas className="ribbons" ref={ribbons} />}
      </div>
      {!light && (
        <button
          type="button"
          className="skip-flight"
          onClick={() => {
            playSound('transition')
            setVisible(false)
          }}
        >
          <span>
            {actions.skip}
            <ArrowRight size={16} />
          </span>
        </button>
      )}
    </>,
    document.body,
  )
}
