import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, Check, Download, X } from 'lucide-react'
import { motion } from 'framer-motion'
import { Button } from './UI'
import { siteConfig as site } from '../data/siteConfig'
import { errorsFor, makeCsv, summary, productLine, getProduct } from '../domain'
const { forms: f, actions, catalog, documents, cookies: c } = site

export function Dialog({ title, close, children }) {
  const ref = useRef(null)
  useEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <motion.div
        className="dialog-content"
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.18 }}
      >
        <button className="dialog-close" aria-label={actions.close} onClick={close}>
          <X size={24} />
        </button>
        <h2>{title}</h2>
        {children}
      </motion.div>
    </dialog>
  )
}

export function Legal({ id, close, back }) {
  const doc = documents.legal[id]
  return (
    <Dialog title={doc.title} close={close}>
      {doc.sections.map(([title, text]) => (
        <div key={title} className="legal-text">
          <h3>{title}</h3>
          <p>{text}</p>
        </div>
      ))}
      <Button variant="frame" onClick={close} icon={back ? ArrowLeft : Check}>
        {back ? actions.back : actions.close}
      </Button>
    </Dialog>
  )
}
function Price({ quote }) {
  return (
    <div className="flex flex-col gap-3">
      <a
        className="btn solid"
        href={catalog.priceUrl || 'data:text/csv;charset=utf-8,' + encodeURIComponent(makeCsv())}
        download={catalog.priceUrl ? true : catalog.priceFile}
      >
        {f.download}
        <Download size={18} />
      </a>
      <Button variant="frame" onClick={quote}>
        {actions.quote}
      </Button>
    </div>
  )
}
function LeadForm({ type, items, toggle, order, removeOrder, legal, success }) {
  const [errors, setErrors] = useState({})
  const [state, setState] = useState('idle')
  const [data, setData] = useState({ name: '', phone: '', email: '', comment: '', consent: false })
  const review = type === 'review'
  const isQuote = type === 'quote'
  const fields =
    type === 'callback'
      ? ['name', 'phone']
      : review
        ? ['name', 'phone', 'comment']
        : ['name', 'phone', 'email', 'comment']
  const change = (key, value) => {
    setData({ ...data, [key]: value })
    setErrors({ ...errors, [key]: null })
  }
  async function submit(event) {
    event.preventDefault()
    if (state === 'pending') return
    const lead = { ...data, type, items: isQuote ? items : [], order: isQuote ? order : null }
    const problems = errorsFor(lead)
    if (Object.keys(problems).length) {
      setErrors(problems)
      event.currentTarget.elements.namedItem(Object.keys(problems)[0])?.focus()
      return
    }
    setState('pending')
    try {
      const response = await fetch('/api/lead', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(lead),
      })
      if (!response.ok || !(await response.json()).ok) throw new Error()
      success()
    } catch {
      setState('failed')
    }
  }
  return (
    <form onSubmit={submit} noValidate>
      {isQuote && !!(items.length || order) && (
        <div className="quote-items">
          {items.length > 0 && <h4>{f.selected}</h4>}
          {items.map((sku) => (
            <div key={sku}>
              {productLine(getProduct(sku))}
              <button type="button" aria-label={actions.remove} onClick={() => toggle(sku)}>
                <X size={18} />
              </button>
            </div>
          ))}
          {order && (
            <>
              <h4>{site.calculator.estimate}</h4>
              <div>
                {summary(order)}
                <button type="button" aria-label={actions.remove} onClick={removeOrder}>
                  <X size={18} />
                </button>
              </div>
            </>
          )}
        </div>
      )}
      {type === 'document' && <h4>{documents.certificate.title}</h4>}
      {fields.map((key) => {
        const Tag = key === 'comment' ? 'textarea' : 'input'
        const optional = (key === 'comment' && !review) || (key === 'email' && type !== 'document')
        return (
          <label className="field" key={key}>
            {key === 'comment' && review ? f.reviewLabel : f[key]}
            {optional ? ' (' + f.optional + ')' : ' *'}
            <Tag
              name={key}
              type={key === 'phone' ? 'tel' : key === 'email' ? 'email' : undefined}
              autoComplete={key === 'phone' ? 'tel' : key}
              required={!optional}
              maxLength={f.limits[key]}
              placeholder={key === 'phone' ? f.phoneHint : undefined}
              value={data[key]}
              onChange={(e) => change(key, e.target.value)}
              aria-invalid={!!errors[key]}
            />
            {errors[key] && <small role="alert">{errors[key]}</small>}
          </label>
        )
      })}
      <div className="consent">
        <input
          type="checkbox"
          name="consent"
          id="consent"
          aria-label={documents.legal.consent.title}
          required
          checked={data.consent}
          onChange={(e) => change('consent', e.target.checked)}
        />
        <div>
          <button type="button" onClick={() => legal('consent')}>
            {f.agree} {f.agreeLink}
          </button>
          <br />
          <button type="button" onClick={() => legal('processing')}>
            {f.policyLink}
          </button>
        </div>
      </div>
      {errors.consent && <small role="alert">{errors.consent}</small>}
      {state === 'failed' && (
        <p role="alert">
          {f.failure} <a href={'mailto:' + site.company.email}>{site.company.email}</a>
        </p>
      )}
      <Button type="submit" className="w-full" disabled={state === 'pending'}>
        {state === 'pending' ? f.pending : review ? f.submitReview : actions.send}
      </Button>
    </form>
  )
}

export function LeadDialog({ type, close, quote, complete, ...props }) {
  const [done, setDone] = useState(false)
  return (
    <Dialog title={done ? f.success : f[type][0]} close={close}>
      <p>{done ? f.reply : f[type][1]}</p>
      {done ? (
        <Button onClick={close} icon={Check}>
          {actions.close}
        </Button>
      ) : type === 'price' ? (
        <Price quote={quote} />
      ) : (
        <LeadForm
          type={type}
          {...props}
          success={() => {
            setDone(true)
            complete(type)
          }}
        />
      )}
    </Dialog>
  )
}
export function Cookies({ choose, legal, show }) {
  const [scrolled, setScrolled] = useState(window.scrollY > 80)
  useEffect(() => {
    const visible = () => {
      if (window.scrollY > 80) setScrolled(true)
    }
    window.addEventListener('scroll', visible, { passive: true })
    return () => window.removeEventListener('scroll', visible)
  }, [])
  if (!scrolled && !show) return null
  return (
    <aside className="cookies">
      <p>
        {c.text}{' '}
        <button className="underline" onClick={() => legal('cookies')}>
          {c.details}
        </button>
      </p>
      <div className="flex gap-4 items-center justify-between">
        <button onClick={() => choose('essential')}>{c.deny}</button>
        <Button icon={null} variant="light" onClick={() => choose('all')}>
          {c.accept}
        </Button>
      </div>
    </aside>
  )
}
