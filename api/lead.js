import express from 'express'
import { createLeads } from '../server/leads.js'

const app = express()
app.use(createLeads(process.env, { requireSmtp: true }))

export default app
