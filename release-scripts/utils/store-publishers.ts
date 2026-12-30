import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import {
  CHROME_STORE_CONFIG,
  EDGE_STORE_CONFIG,
  FF_GECKO,
  FIREFOX_AMO_CONFIG,
} from '../../external.release.scripts.config'
import {
  AMO_API_BASE_URL,
  CWS_API_BASE_URL,
  CWS_OAUTH_SCOPE_URL,
  CWS_OAUTH_TOKEN_URL,
  CWS_UPLOAD_BASE_URL,
  EDGE_API_BASE_URL,
} from './URLs'

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

function requireEnv(name: string): string {
  const val = process.env[name]
  if (!val) throw new Error(`Missing required environment variable: ${name}`)
  return val
}

// ─── 1. Chrome Web Store API v2 (Service Account) ────────────────────────────
interface ServiceAccountKey {
  client_email: string
  private_key: string
  token_uri?: string
}

function loadServiceAccount(): ServiceAccountKey {
  const inlineJson = process.env.CWS_SERVICE_ACCOUNT_JSON?.trim()
  if (inlineJson) {
    return JSON.parse(inlineJson) as ServiceAccountKey
  }

  const saPath = process.env.CWS_SERVICE_ACCOUNT_PATH?.trim()
  if (!saPath) {
    throw new Error(
      'Missing Chrome Web Store credentials. Set CWS_SERVICE_ACCOUNT_PATH (path to JSON key file) or CWS_SERVICE_ACCOUNT_JSON in your environment.',
    )
  }
  if (!fs.existsSync(saPath)) {
    throw new Error(`CWS_SERVICE_ACCOUNT_PATH file not found: ${saPath}`)
  }
  return JSON.parse(fs.readFileSync(saPath, 'utf8')) as ServiceAccountKey
}

async function getChromeWebStoreAccessToken(): Promise<string> {
  const sa = loadServiceAccount()
  if (!sa.client_email || !sa.private_key) {
    throw new Error('Invalid Service Account JSON: missing client_email or private_key.')
  }

  const tokenUrl = sa.token_uri || CWS_OAUTH_TOKEN_URL
  const now = Math.floor(Date.now() / 1000)

  const header = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT' })).toString('base64url')
  const payload = Buffer.from(
    JSON.stringify({
      iss: sa.client_email,
      scope: CWS_OAUTH_SCOPE_URL,
      aud: tokenUrl,
      iat: now,
      exp: now + 3600,
    }),
  ).toString('base64url')

  const unsigned = `${header}.${payload}`
  const signature = crypto
    .sign('RSA-SHA256', Buffer.from(unsigned), sa.private_key)
    .toString('base64url')

  const tokenRes = await fetch(tokenUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: `${unsigned}.${signature}`,
    }),
  })
  if (!tokenRes.ok) {
    throw new Error(`CWS Service Account auth failed (${tokenRes.status}): ${await tokenRes.text()}`)
  }
  const { access_token } = (await tokenRes.json()) as { access_token: string }
  return access_token
}

export async function publishToChromeWebStore(zipPath: string): Promise<void> {
  const { extensionId, publisherId, publish } = CHROME_STORE_CONFIG
  if (!extensionId || !publisherId) {
    throw new Error('CHROME_STORE_CONFIG.extensionId and publisherId must be set in config.')
  }

  const token = await getChromeWebStoreAccessToken()
  const itemName = `publishers/${publisherId}/items/${extensionId}`
  const zipBuffer = fs.readFileSync(zipPath)

  // Upload ZIP package
  const uploadRes = await fetch(`${CWS_UPLOAD_BASE_URL}${itemName}:upload`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/zip',
    },
    body: zipBuffer,
  })
  if (!uploadRes.ok) {
    throw new Error(`CWS upload failed (${uploadRes.status}): ${await uploadRes.text()}`)
  }
  let status = (await uploadRes.json()) as { uploadState?: string }

  // Poll until upload processing finishes
  for (let i = 0; i < 20 && status.uploadState === 'IN_PROGRESS'; i++) {
    await sleep(3000)
    const pollRes = await fetch(`${CWS_API_BASE_URL}${itemName}:fetchStatus`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    status = (await pollRes.json()) as { uploadState?: string }
  }

  if (status.uploadState !== 'SUCCEEDED') {
    throw new Error(`CWS upload did not succeed: ${JSON.stringify(status)}`)
  }
  console.log('✔ Chrome Web Store: package uploaded')

  if (publish) {
    const pubRes = await fetch(`${CWS_API_BASE_URL}${itemName}:publish`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    })
    if (!pubRes.ok) {
      throw new Error(`CWS publish failed (${pubRes.status}): ${await pubRes.text()}`)
    }
    console.log('✔ Chrome Web Store: submitted for review')
  }
}

// ─── 2. Microsoft Edge Add-ons API v1.1 ──────────────────────────────────────
export async function publishToEdgeAddons(zipPath: string): Promise<void> {
  const clientId = requireEnv('EDGE_CLIENT_ID')
  const apiKey = requireEnv('EDGE_API_KEY')
  const { productId, publish, notes } = EDGE_STORE_CONFIG

  if (!productId) {
    throw new Error('EDGE_STORE_CONFIG.productId must be set in config.')
  }

  const baseUrl = `${EDGE_API_BASE_URL}${productId}`
  const authHeaders = {
    Authorization: `ApiKey ${apiKey}`,
    'X-ClientID': clientId,
  }

  // Upload package to draft
  const uploadRes = await fetch(`${baseUrl}/submissions/draft/package`, {
    method: 'POST',
    headers: {
      ...authHeaders,
      'Content-Type': 'application/zip',
    },
    body: fs.readFileSync(zipPath),
  })
  if (uploadRes.status !== 202) {
    throw new Error(`Edge upload failed (${uploadRes.status}): ${await uploadRes.text()}`)
  }

  const operationId = uploadRes.headers.get('Location')
  if (operationId) {
    for (let i = 0; i < 20; i++) {
      await sleep(3000)
      const opRes = await fetch(`${baseUrl}/submissions/draft/package/operations/${operationId}`, {
        headers: authHeaders,
      })
      const opData = (await opRes.json()) as { status?: string; message?: string }
      if (opData.status === 'Succeeded') break
      if (opData.status === 'Failed') {
        throw new Error(`Edge package validation failed: ${JSON.stringify(opData)}`)
      }
    }
  }
  console.log('✔ Microsoft Edge Add-ons: package uploaded')

  if (publish) {
    const pubRes = await fetch(`${baseUrl}/submissions`, {
      method: 'POST',
      headers: {
        ...authHeaders,
        'Content-Type': 'text/plain',
      },
      body: notes ?? '',
    })
    if (pubRes.status !== 202) {
      throw new Error(`Edge publish failed (${pubRes.status}): ${await pubRes.text()}`)
    }
    console.log('✔ Microsoft Edge Add-ons: submitted for certification')
  }
}

// ─── 3. Firefox Add-ons (AMO) API v5 ─────────────────────────────────────────
function createAmoJwt(issuer: string, secret: string): string {
  const issuedAt = Math.floor(Date.now() / 1000)
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url')
  const payload = Buffer.from(
    JSON.stringify({
      iss: issuer,
      jti: crypto.randomUUID(),
      iat: issuedAt,
      exp: issuedAt + 60,
    }),
  ).toString('base64url')
  const signature = crypto
    .createHmac('sha256', secret)
    .update(`${header}.${payload}`)
    .digest('base64url')
  return `${header}.${payload}.${signature}`
}

export async function publishToFirefoxAmo(zipPath: string, sourceZipPath?: string): Promise<void> {
  const issuer = requireEnv('AMO_JWT_ISSUER')
  const secret = requireEnv('AMO_JWT_SECRET')
  const addonId = FF_GECKO.id
  const { channel, uploadSource, buildInstructionsPath } = FIREFOX_AMO_CONFIG

  if (!addonId || addonId === 'your-extension@example.com') {
    throw new Error('FF_GECKO.id must be configured with your real Firefox add-on ID.')
  }

  const authHeader = () => ({ Authorization: `JWT ${createAmoJwt(issuer, secret)}` })

  // 1. Upload bundle
  const form = new FormData()
  form.append('upload', new Blob([fs.readFileSync(zipPath)]), path.basename(zipPath))
  form.append('channel', channel)

  const uploadRes = await fetch(`${AMO_API_BASE_URL}/upload/`, {
    method: 'POST',
    headers: authHeader(),
    body: form,
  })
  if (!uploadRes.ok) {
    throw new Error(`AMO upload failed (${uploadRes.status}): ${await uploadRes.text()}`)
  }
  let uploadData = (await uploadRes.json()) as {
    uuid: string
    processed: boolean
    valid: boolean
    validation?: unknown
  }

  // 2. Poll validation
  for (let i = 0; i < 30 && !uploadData.processed; i++) {
    await sleep(3000)
    const pollRes = await fetch(`${AMO_API_BASE_URL}/upload/${uploadData.uuid}/`, {
      headers: authHeader(),
    })
    uploadData = (await pollRes.json()) as typeof uploadData
  }

  if (!uploadData.valid) {
    throw new Error(`AMO validation failed: ${JSON.stringify(uploadData.validation)}`)
  }
  console.log('✔ Firefox AMO: bundle validated')

  // 3. Attach validated upload as a new version (+ source archive & reviewer build notes)
  const versionForm = new FormData()
  versionForm.append('upload', uploadData.uuid)

  if (uploadSource && sourceZipPath) {
    if (!fs.existsSync(sourceZipPath)) {
      throw new Error(`Firefox AMO source archive not found at: ${sourceZipPath}`)
    }
    versionForm.append(
      'source',
      new Blob([fs.readFileSync(sourceZipPath)]),
      path.basename(sourceZipPath),
    )
    console.log(`  ↳ Attaching source archive: ${sourceZipPath}`)
  }

  if (buildInstructionsPath) {
    if (fs.existsSync(buildInstructionsPath)) {
      const notes = fs.readFileSync(buildInstructionsPath, 'utf8')
      versionForm.append('approval_notes', notes)
      console.log(`  ↳ Attaching build instructions: ${buildInstructionsPath}`)
    } else {
      console.warn(
        `⚠ FIREFOX_AMO_CONFIG.buildInstructionsPath ("${buildInstructionsPath}") not found — skipping approval_notes.`,
      )
    }
  }

  const verRes = await fetch(`${AMO_API_BASE_URL}/addon/${encodeURIComponent(addonId)}/versions/`, {
    method: 'POST',
    headers: authHeader(),
    body: versionForm,
  })
  if (!verRes.ok) {
    throw new Error(`AMO version creation failed (${verRes.status}): ${await verRes.text()}`)
  }
  console.log(`✔ Firefox AMO: version submitted (${channel})`)
}
