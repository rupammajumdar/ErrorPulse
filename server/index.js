import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import cors from 'cors'
import dotenv from 'dotenv'
import express from 'express'
import { OAuth2Client } from 'google-auth-library'
import jwt from 'jsonwebtoken'
import mongoose from 'mongoose'
import { Mistake } from './models/Mistake.js'
import { Test } from './models/Test.js'
import { User } from './models/User.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: path.join(__dirname, '.env') })

const app = express()
const PORT = Number(process.env.PORT) || 5000
const MONGODB_URI = process.env.MONGODB_URI
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || process.env.VITE_GOOGLE_CLIENT_ID || ''
const JWT_SECRET = process.env.JWT_SECRET || 'errorpulse-dev-secret-change-in-production'

const googleClient = new OAuth2Client(GOOGLE_CLIENT_ID || undefined)

app.use(cors())
// Higher limit to allow base64 question screenshots from Log Mistake
app.use(express.json({ limit: '15mb' }))

function signAppToken(user) {
  return jwt.sign(
    {
      sub: String(user._id),
      email: user.email,
      name: user.name,
    },
    JWT_SECRET,
    { expiresIn: '30d' }
  )
}

async function requireAuth(req, res, next) {
  const header = req.headers.authorization || ''
  if (!header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required. Please sign in with Google.' })
  }

  const token = header.slice('Bearer '.length).trim()
  try {
    const decoded = jwt.verify(token, JWT_SECRET)
    req.userId = decoded.sub
    return next()
  } catch {
    return res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' })
  }
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    mongoConnected: mongoose.connection.readyState === 1,
    database: mongoose.connection.name || null,
    googleAuthConfigured: Boolean(GOOGLE_CLIENT_ID),
  })
})

// Google Sign-In Endpoint
app.post('/api/auth/google', async (req, res) => {
  const { credential } = req.body || {}

  if (!GOOGLE_CLIENT_ID) {
    return res.status(503).json({
      error: 'GOOGLE_CLIENT_ID is not configured in server/.env yet.',
    })
  }

  if (!credential || typeof credential !== 'string') {
    return res.status(400).json({ error: 'Missing Google ID token credential.' })
  }

  try {
    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: GOOGLE_CLIENT_ID,
    })
    const payload = ticket.getPayload()

    if (!payload?.sub || !payload?.email) {
      return res.status(401).json({ error: 'Invalid Google account payload.' })
    }

    const user = await User.findOneAndUpdate(
      { googleId: payload.sub },
      {
        $set: {
          email: payload.email,
          name: payload.name || payload.email.split('@')[0],
          picture: payload.picture || '',
        },
        $setOnInsert: {
          googleId: payload.sub,
        },
      },
      { new: true, upsert: true }
    )

    const token = signAppToken(user)
    return res.json({ token, user })
  } catch (err) {
    console.error('Google token verification failed:', err.message)
    return res.status(401).json({ error: 'Google sign-in verification failed.' })
  }
})

// Restore current logged-in user
app.get('/api/auth/me', requireAuth, async (req, res) => {
  try {
    const user = await User.findById(req.userId)
    if (!user) {
      return res.status(404).json({ error: 'User account not found.' })
    }
    return res.json({ user })
  } catch (err) {
    return res.status(500).json({ error: err.message })
  }
})

// Mistakes CRUD (scoped to authenticated user)
app.get('/api/mistakes', requireAuth, async (req, res) => {
  try {
    const items = await Mistake.find({ userId: req.userId }).sort({ createdAt: -1 })
    res.json(items)
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

app.post('/api/mistakes', requireAuth, async (req, res) => {
  try {
    const created = await Mistake.create({
      ...req.body,
      userId: req.userId,
    })
    res.status(201).json(created)
  } catch (err) {
    res.status(400).json({ error: err.message })
  }
})

app.patch('/api/mistakes/:id', requireAuth, async (req, res) => {
  try {
    const updated = await Mistake.findOneAndUpdate(
      { _id: req.params.id, userId: req.userId },
      req.body,
      { new: true, runValidators: true }
    )
    if (!updated) {
      return res.status(404).json({ error: 'Mistake not found' })
    }
    res.json(updated)
  } catch (err) {
    res.status(400).json({ error: err.message })
  }
})

app.delete('/api/mistakes/:id', requireAuth, async (req, res) => {
  try {
    const deleted = await Mistake.findOneAndDelete({
      _id: req.params.id,
      userId: req.userId,
    })
    if (!deleted) {
      return res.status(404).json({ error: 'Mistake not found' })
    }
    res.json({ ok: true, id: req.params.id })
  } catch (err) {
    res.status(400).json({ error: err.message })
  }
})

// Tests CRUD (scoped to authenticated user)
app.get('/api/tests', requireAuth, async (req, res) => {
  try {
    const tests = await Test.find({ userId: req.userId }).sort({
      test_date: -1,
      createdAt: -1,
    })
    res.json(tests)
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

app.post('/api/tests', requireAuth, async (req, res) => {
  try {
    const created = await Test.create({
      ...req.body,
      userId: req.userId,
    })
    res.status(201).json(created)
  } catch (err) {
    res.status(400).json({ error: err.message })
  }
})

app.delete('/api/tests/:id', requireAuth, async (req, res) => {
  try {
    const deleted = await Test.findOneAndDelete({
      _id: req.params.id,
      userId: req.userId,
    })
    if (!deleted) {
      return res.status(404).json({ error: 'Test not found' })
    }
    res.json({ ok: true, id: req.params.id })
  } catch (err) {
    res.status(400).json({ error: err.message })
  }
})

// Serve built Vite frontend from dist/ in production (single Railway service)
const distDir = path.join(__dirname, '..', 'dist')
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir))
  app.get('/{*splat}', (req, res) => {
    if (req.path.startsWith('/api/')) {
      return res.status(404).json({ error: 'API route not found' })
    }
    return res.sendFile(path.join(distDir, 'index.html'))
  })
}

async function start() {
  // Listen on 0.0.0.0 immediately so Railway's proxy always reaches the app
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ErrorPulse API running on http://0.0.0.0:${PORT}`)
    if (!GOOGLE_CLIENT_ID) {
      console.warn('Warning: GOOGLE_CLIENT_ID is not set.')
    }
    if (!MONGODB_URI) {
      console.error('Error: MONGODB_URI is not set.')
    }
  })

  if (!MONGODB_URI) return

  try {
    await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 10000 })
    console.log(`MongoDB connected to database: ${mongoose.connection.name}`)
  } catch (err) {
    console.error('MongoDB connection failed:', err.message)
  }
}

start()
