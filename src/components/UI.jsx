import { useRef, useState } from 'react'
import { ArrowUpRight, Volume2, VolumeX } from 'lucide-react'
import { siteConfig as site } from '../data/siteConfig'
import { playAnchorSound, setSoundsEnabled, soundsEnabled } from '../sound'

const reducedMotionQuery = '(prefers-reduced-motion: reduce)'

export function Brand() {
  return (
    <a className="brand inline-flex items-center" href="#home" onClick={playAnchorSound}>
      <img src="/mark.svg" width="48" height="44" alt="" />
      {site.company.brand}
    </a>
  )
}
export function SoundToggle() {
  const [enabled, setEnabled] = useState(soundsEnabled)
  const Icon = enabled ? Volume2 : VolumeX
  return (
    <button
      type="button"
      className="sound-toggle"
      aria-label={site.actions.sound}
      aria-pressed={enabled}
      title={enabled ? site.actions.muteSound : site.actions.enableSound}
      onClick={() => {
        setSoundsEnabled(!enabled)
        setEnabled(!enabled)
      }}
    >
      <Icon size={18} aria-hidden="true" />
    </button>
  )
}
export function RippleButton({ children, className = '', onClick, ...props }) {
  const ripple = useRef(null)

  function handleClick(event) {
    if (matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)').matches) {
      const wave = ripple.current
      const { left, top, width, height } = wave.parentElement.getBoundingClientRect()
      const x = event.detail ? Math.max(0, Math.min(width, event.clientX - left)) : width / 2
      const y = event.detail ? Math.max(0, Math.min(height, event.clientY - top)) : height / 2
      const radius = Math.hypot(Math.max(x, width - x), Math.max(y, height - y))

      wave.getAnimations().forEach((animation) => animation.cancel())
      Object.assign(wave.style, {
        left: `${x - radius}px`,
        top: `${y - radius}px`,
        width: `${radius * 2}px`,
        height: `${radius * 2}px`,
      })
      wave.animate(
        [
          { transform: 'scale(0)', opacity: 0.34 },
          { transform: 'scale(1)', opacity: 0 },
        ],
        { duration: 520, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' },
      )
    }
    onClick?.(event)
  }

  return (
    <button type="button" className={`ripple-button ${className}`} onClick={handleClick} {...props}>
      {children}
      <span className="button-ripple" aria-hidden="true">
        <span ref={ripple} />
      </span>
    </button>
  )
}
export function Button({
  children,
  variant = 'solid',
  className = '',
  icon: Icon = ArrowUpRight,
  ...props
}) {
  return (
    <RippleButton className={['btn', variant, className].join(' ')} {...props}>
      {children}
      {Icon && <Icon aria-hidden size={19} strokeWidth={1.8} />}
    </RippleButton>
  )
}
export function Eyebrow({ children }) {
  return (
    <div className="eyebrow flex items-center">
      <span aria-hidden />
      {children}
    </div>
  )
}
export function Heading({ data }) {
  return (
    <div className="section-title">
      <Eyebrow>{data.heading}</Eyebrow>
      <h2>{data.title}</h2>
    </div>
  )
}
export function Section({ id, children, className = '' }) {
  return (
    <section id={id} className={'section ' + className}>
      <div className="wrap layer">{children}</div>
    </section>
  )
}
export function ProductImage({ product, hero = false }) {
  const c = site.catalog
  const coords = c.sprites[product.image]
  const brightness = c.brightness[product.color] ?? 1
  const style = brightness === 1 ? {} : { filter: 'brightness(' + brightness + ')' }
  if (coords)
    Object.assign(style, { left: -100 * coords[0] + '%', top: -100 * coords[1] + '%', width: '300%' })
  return (
    <picture className="product-image">
      {hero && <source media="(hover: none)" srcSet={coords ? c.catalogSprite : c.heroGloveSmall} />}
      <img
        style={style}
        src={coords ? (hero ? c.imageUrl : c.catalogSprite) : hero ? c.dotUrl : c.catalogGlove}
        fetchPriority={hero ? 'high' : undefined}
        decoding="async"
        alt={product.name}
        loading={hero ? 'eager' : 'lazy'}
        draggable={false}
      />
    </picture>
  )
}
