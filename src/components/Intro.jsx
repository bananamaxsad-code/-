import { useState, useEffect, useRef } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  Download,
  Factory,
  Headset,
  Menu,
  Package,
  Phone,
  Truck,
  X,
} from 'lucide-react'
import { AnimatePresence, motion } from 'framer-motion'
import { Brand, Button, Eyebrow, ProductImage, RippleButton } from './UI'
import { siteConfig as site } from '../data/siteConfig'
import { tel, serial, getProduct } from '../domain'
const { company, hero, actions } = site

export function Header({ open }) {
  const [panel, setPanel] = useState(null)
  const bar = useRef(null)
  useEffect(() => {
    const outside = (e) => {
      if (!bar.current?.contains(e.target) || e.key === 'Escape') setPanel(null)
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', outside)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', outside)
    }
  }, [])
  const links = site.nav.map(([id, text]) => (
    <a href={'#' + id} key={id} onClick={() => setPanel(null)}>
      {text}
    </a>
  ))
  const phones = company.phones.map((p) => (
    <a key={p} href={tel(p)}>
      {p}
    </a>
  ))
  const callback = () => {
    setPanel(null)
    open('callback')
  }
  return (
    <header ref={bar}>
      <div className="wrap topbar flex items-center justify-between">
        <Brand />
        <nav className="desktop-nav">{links}</nav>
        <div className="flex items-center header-actions">
          <div className="header-phones relative">
            <button
              className="flex items-center gap-1"
              onClick={() => setPanel(panel === 'tel' ? null : 'tel')}
              aria-expanded={panel === 'tel'}
              aria-label={actions.phones}
            >
              {company.phones[0]} <ChevronDown size={15} />
            </button>
            {panel === 'tel' && <div className="phone-list">{phones}</div>}
          </div>
          <span className="hours">{company.hours}</span>
          <RippleButton className="callback flex items-center justify-center gap-2" onClick={callback}>
            <Phone size={15} />
            {actions.callback}
          </RippleButton>
          <button
            className="menu-toggle"
            onClick={() => setPanel(panel === 'nav' ? null : 'nav')}
            aria-label={panel === 'nav' ? actions.close : actions.menu}
            aria-expanded={panel === 'nav'}
          >
            {panel === 'nav' ? <X /> : <Menu />}
          </button>
        </div>
      </div>
      {panel === 'nav' && (
        <nav className="mobile-menu" onClick={() => setPanel(null)}>
          {links}
          <div>
            {phones}
            <span className="hours">{company.hours}</span>
          </div>
        </nav>
      )}
    </header>
  )
}

const icons = [Factory, Package, Truck, Headset]
function Showcase() {
  const [index, show] = useState(0)
  const n = hero.slides.length
  const item = getProduct(hero.slides[index])
  const change = (offset) => show((i) => (i + offset + n) % n)
  return (
    <div className="showcase" aria-live="polite">
      <svg className="absolute" width="0" height="0" aria-hidden>
        <filter id="studio" x="0%" y="0%" width="100%" height="100%" colorInterpolationFilters="sRGB">
          <feColorMatrix
            type="matrix"
            in="SourceGraphic"
            values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  10 10 10 0 -0.5"
          />
        </filter>
      </svg>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          className="presentation"
          key={index}
          initial={{ opacity: 0, x: 12 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -12 }}
          transition={{ duration: 0.22 }}
          drag="x"
          dragConstraints={{ left: 0, right: 0 }}
          dragElastic={0.15}
          onDragEnd={(_, info) => {
            if (Math.abs(info.offset.x) > 55) change(info.offset.x < 0 ? 1 : -1)
          }}
        >
          <ProductImage product={item} hero />
        </motion.div>
      </AnimatePresence>
      <div className="callout">
        <svg viewBox="0 0 124 55" fill="none" aria-hidden>
          <path d="M12 12L55 52H124" stroke="currentColor" />
          <circle cx="12" cy="12" r="10.5" stroke="currentColor" />
          <circle cx="12" cy="12" r="4" fill="currentColor" />
        </svg>
        <strong>{site.catalog.coatingText(item.coat)}</strong>
        <small>{item.specs.slice(0, 2).join(' · ')}</small>
      </div>
      <div className="slide-controls flex items-center">
        <span>{serial(index + 1)}</span>
        <div className="meter">
          <div style={{ width: (100 * (index + 1)) / n + '%' }} />
        </div>
        <span className="muted">{serial(n)}</span>
        <RippleButton aria-label={hero.previous} onClick={() => change(-1)}>
          <ArrowLeft size={20} />
        </RippleButton>
        <RippleButton aria-label={hero.next} onClick={() => change(1)}>
          <ArrowRight size={20} />
        </RippleButton>
      </div>
    </div>
  )
}

export function Intro({ open }) {
  return (
    <>
      <section className="hero" data-dark>
        <div className="wrap layer hero-layout">
          <div className="hero-copy">
            <Eyebrow>{hero.label}</Eyebrow>
            <h1>
              {hero.title.map((line) => (
                <span key={line}>{line}</span>
              ))}
            </h1>
            <ul>
              {hero.benefits.map((text) => (
                <li className="flex items-center" key={text}>
                  <Check size={19} strokeWidth={1.9} />
                  {text}
                </li>
              ))}
            </ul>
            <div className="hero-cta flex">
              <Button variant="light" onClick={() => open('quote')}>
                {actions.quote}
              </Button>
              <Button variant="outline" icon={Download} onClick={() => open('price')}>
                {actions.price}
              </Button>
            </div>
          </div>
          <Showcase />
        </div>
      </section>
      <section className="stats">
        <div className="wrap layer grid grid-cols-2 md:grid-cols-4">
          {hero.stats.map(([value, label], i) => {
            const Icon = icons[i]
            return (
              <div className="stat flex items-center" key={label}>
                <Icon aria-hidden strokeWidth={1.35} />
                <div>
                  <strong>{value}</strong>
                  <p>{label}</p>
                </div>
              </div>
            )
          })}
        </div>
      </section>
    </>
  )
}
