import { useState } from 'react'
import {
  ArrowUp,
  ArrowUpRight,
  BadgeCheck,
  Clock3,
  Download,
  Factory,
  FileText,
  HandCoins,
  MapPin,
  UserRound,
} from 'lucide-react'
import { Button, Brand, Section, Heading } from './UI'
import { siteConfig as site } from '../data/siteConfig'
import { serial, tel } from '../domain'
import { playAnchorSound } from '../sound'
const { company, quality: q, samples, process: steps, actions, documents: docs, contacts } = site
const advantageIcons = [Factory, Clock3, UserRound, HandCoins]

export function FactoryInfo({ open }) {
  return (
    <>
      <Section id="factory">
        <div className="quality grid lg:grid-cols-2">
          <img src={q.image} loading="lazy" alt={q.alt} />
          <div>
            <Heading data={q} />
            <p>{q.text}</p>
            <table>
              <caption>{q.caption}</caption>
              <thead>
                <tr>
                  {q.columns.map((col) => (
                    <th key={col}>{col}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {q.rows.map((row) => (
                  <tr key={row[0]}>
                    {row.map((cell) => (
                      <td key={cell}>{cell}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </Section>
      <section className="samples" data-dark>
        <div className="wrap layer md:flex justify-between items-center">
          <div>
            <Heading data={samples} />
            <p>{samples.text}</p>
          </div>
          <Button variant="light" onClick={() => open('samples')}>
            {actions.samples}
          </Button>
        </div>
      </section>
      <Section id="process">
        <Heading data={steps} />
        <div className="process grid md:grid-cols-2 xl:grid-cols-4">
          {steps.steps.map(([title, text], i) => (
            <article key={title}>
              <div className="step-marker">
                {serial(i + 1)}
                <span />
              </div>
              <h3>{title}</h3>
              <p>{text}</p>
            </article>
          ))}
          {steps.advantages.map(([title, text], i) => {
            const Icon = advantageIcons[i]
            return (
              <article className="advantage" key={title}>
                <Icon size={34} strokeWidth={1.4} />
                <h3>{title}</h3>
                <p>{text}</p>
              </article>
            )
          })}
        </div>
        <Button variant="frame" onClick={() => open('review')}>
          {actions.review}
        </Button>
      </Section>
    </>
  )
}
function LegalLinks({ legal }) {
  return (
    <div className="legal-links flex flex-wrap">
      {Object.entries(docs.legal).map(([id, doc]) => (
        <button key={id} onClick={() => legal(id)}>
          {doc.title}
        </button>
      ))}
    </div>
  )
}
export function Documents({ open, legal }) {
  return (
    <Section id="documents">
      <Heading data={docs} />
      <div className="docs grid md:grid-cols-2">
        {[docs.certificate, docs.declaration].map((doc, i) => {
          const Icon = i ? FileText : BadgeCheck
          return (
            <article key={doc.title}>
              <div className="flex items-center justify-between">
                <Icon size={38} strokeWidth={1.3} />
                <small>{doc.statusText}</small>
              </div>
              <h3>{doc.title}</h3>
              {doc.docNumber && <code>{doc.docNumber}</code>}
              {doc.validUntil && <p>{doc.dateText ? doc.dateText(doc.validUntil) : doc.validUntil}</p>}
              <p>{doc.description}</p>
              <div className="mt-auto pt-6">
                {doc.fileUrl ? (
                  <a className="btn solid" href={doc.fileUrl} download>
                    {docs.download}
                    <Download size={18} />
                  </a>
                ) : (
                  <Button onClick={() => open('document')}>{docs.request}</Button>
                )}
              </div>
            </article>
          )
        })}
      </div>
      <LegalLinks legal={legal} />
    </Section>
  )
}
const points = company.addresses.map((item, index) => item.point + ',pm2blm' + (index + 1)).join('~')
const params = new URLSearchParams({ ll: company.mapCenter, z: company.zoom, pt: points, l: 'map' })
export function Contacts({ open, allowMap }) {
  const [load, setLoad] = useState(false)
  return (
    <Section id="contacts">
      <div className="contacts grid lg:grid-cols-2">
        <div>
          <Heading data={contacts} />
          <div className="contact-lines flex flex-col items-start">
            {company.phones.map((p) => (
              <a key={p} href={tel(p)}>
                {p}
              </a>
            ))}
            <small>
              {contacts.hours} · {company.hours}
            </small>
            <a href={'mailto:' + company.email}>{company.email}</a>
          </div>
          {company.addresses.map((a, i) => (
            <a
              key={a.label}
              target="_blank"
              rel="noreferrer"
              className="address flex items-center gap-3"
              href={'https://yandex.ru/maps/?ll=' + a.point + '&z=17&pt=' + a.point}
            >
              <span>{serial(i + 1)}</span>
              <div>
                <strong>{a.label}</strong>
                <p>{a.address}</p>
              </div>
              <ArrowUpRight size={18} />
            </a>
          ))}
        </div>
        <div className="map">
          {load || (allowMap && matchMedia('(hover: hover)').matches) ? (
            <iframe
              title={contacts.map}
              loading="lazy"
              src={
                'https://yandex.ru/map-widget/v1/?source=constructor-api&lang=ru_RU&scroll=false&' +
                params
              }
              allowFullScreen
            />
          ) : (
            <div className="flex flex-col gap-6 items-center">
              <MapPin size={42} strokeWidth={1.4} />
              <Button onClick={() => setLoad(true)}>{contacts.show}</Button>
            </div>
          )}
          <a target="_blank" rel="noreferrer" href={'https://yandex.ru/maps/?' + params}>
            {contacts.external}
            <ArrowUpRight size={16} />
          </a>
        </div>
      </div>
      <div className="questions md:flex items-center justify-between">
        <div>
          <h3>{contacts.question}</h3>
          <p>{contacts.invite}</p>
        </div>
        <Button onClick={() => open('callback')}>{actions.callback}</Button>
      </div>
    </Section>
  )
}
export function Footer({ legal, settings }) {
  return (
    <footer data-dark>
      <div className="wrap layer">
        <div className="flex flex-wrap gap-6 items-center justify-between">
          <Brand />
          <span>{company.description}</span>
          <a href="#home" className="up flex gap-2 items-center" onClick={playAnchorSound}>
            {actions.up}
            <ArrowUp size={18} />
          </a>
        </div>
        <LegalLinks legal={legal} />
        <div className="flex flex-wrap gap-4 justify-between">
          <span>
            © {company.year} {company.name}
          </span>
          <button onClick={settings}>{site.cookies.settings}</button>
        </div>
      </div>
    </footer>
  )
}
