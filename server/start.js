import express from 'express'
import { existsSync } from 'node:fs'
import { createLeads } from './leads.js'

if (existsSync('.env')) process.loadEnvFile('.env')
const app = express()
app.use(createLeads())
app.use(express.static('dist'))
app.listen(Number(process.env.PORT || 3000))
