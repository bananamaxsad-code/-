import { mkdir, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import express from 'express'
import nodemailer from 'nodemailer'
import { z } from 'zod'
import { siteConfig as site } from '../src/data/siteConfig.js'
import { getProduct, errorsFor, productLine, summary } from '../src/domain.js'

const { calculator: calc, catalog, forms: f } = site
const schema = z.object({
  type: z.enum(['quote', 'callback', 'samples', 'review', 'document']),
  name: z.string().trim().max(f.limits.name),
  phone: z.string().max(f.limits.phone),
  email: z.string().trim().max(f.limits.email),
  comment: z.string().trim().max(f.limits.comment),
  consent: z.literal(true),
  items: z.array(z.string().refine((sku) => !!getProduct(sku))).max(site.products.length),
  order: z
    .object({
      quantity: z.number().int().min(calc.min).max(calc.max),
      count: z.number().refine((n) => catalog.threads.includes(n)),
      color: z.enum(Object.keys(catalog.colors)),
      coat: z.enum(Object.keys(catalog.coatings)),
    })
    .nullable(),
})
function formatLead(data) {
  const details = data.items.map((sku) => productLine(getProduct(sku)))
  if (data.order) details.push(summary(data.order))
  if (data.type === 'document') details.push(site.documents.certificate.title)
  return {
    id: randomUUID(),
    createdAt: new Date().toISOString(),
    consentVersion: f.consentVersion,
    ...data,
    details,
  }
}
function message(lead) {
  return [
    f[lead.type][0],
    [f.time, lead.createdAt],
    [f.name, lead.name],
    [f.phone, lead.phone],
    [f.email, lead.email],
    [f.comment, lead.comment],
    [f.details, lead.details.join('\n')],
    [f.agreement, lead.consentVersion],
  ]
    .map((v) => (Array.isArray(v) ? v.join(' — ') : v))
    .join('\n')
}
// Без настройки SMTP входящие сохраняются вне корня сайта. Статика не обслуживает этот каталог.
export function createLeads(env = process.env, { requireSmtp = false } = {}) {
  const directory = env.LEADS_DIR || join(homedir(), '.specnit', 'inbox')
  const mailer =
    env.SMTP_HOST &&
    nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: Number(env.SMTP_PORT || 465),
      secure: (env.SMTP_PORT || '465') === '465',
      auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
      connectionTimeout: 10000,
      socketTimeout: 20000,
    })
  const api = express.Router()
  const attempts = new Map()
  api.post('/api/lead', express.json({ limit: '24kb' }), async (req, res) => {
    const ip = req.socket.remoteAddress
    const now = Date.now()
    for (const [key, value] of attempts) if (value.expiry < now) attempts.delete(key)
    const entry = attempts.get(ip) || { count: 0, expiry: now + 60000 }
    attempts.set(ip, entry)
    if (++entry.count > 15) return res.sendStatus(429)
    const result = schema.safeParse(req.body)
    if (!result.success || Object.keys(errorsFor(result.data)).length) return res.sendStatus(400)
    if (requireSmtp && (!mailer || !env.SMTP_USER || !env.SMTP_PASS)) return res.sendStatus(503)
    const lead = formatLead(result.data)
    try {
      if (mailer) {
        const sent = await mailer.sendMail({
          from: env.SMTP_USER,
          to: env.LEAD_TO || site.company.email,
          subject: f.subject + ' — ' + f[lead.type][0],
          text: message(lead),
          disableFileAccess: true,
          disableUrlAccess: true,
        })
        if (!sent.accepted?.length) return res.sendStatus(502)
      } else {
        await mkdir(directory, { recursive: true, mode: 0o700 })
        await writeFile(join(directory, lead.id + '.json'), JSON.stringify(lead, null, 2), {
          flag: 'wx',
          mode: 0o600,
        })
      }
      res.status(201).json({ ok: true })
    } catch {
      res.sendStatus(503)
    }
  })
  api.use((error, req, res, next) => res.sendStatus(error.status === 413 ? 413 : 400))
  return api
}
