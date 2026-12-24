function firebaseProjectId() {
  return (
    process.env.FIREBASE_PROJECT_ID?.trim() ||
    process.env.VITE_FIREBASE_PROJECT_ID?.trim() ||
    'mplace-id'
  )
}

export async function verifyFirebaseIdToken(token) {
  const projectId = firebaseProjectId()
  const parts = token.split('.')
  if (parts.length !== 3) throw new Error('Malformed Firebase token')
  const [headerPart, payloadPart, signaturePart] = parts
  const decode = (part) =>
    JSON.parse(
      Buffer.from(
        part.replace(/-/g, '+').replace(/_/g, '/'),
        'base64',
      ).toString('utf8'),
    )
  const header = decode(headerPart)
  const payload = decode(payloadPart)
  const now = Math.floor(Date.now() / 1000)

  if (header.alg !== 'RS256' || !header.kid)
    throw new Error('Invalid Firebase token header')
  if (payload.aud !== projectId)
    throw new IdentityError(
      'Firebase project mismatch. Ask the administrator to check the preview project ID.',
      401,
    )
  if (payload.iss !== `https://securetoken.google.com/${projectId}`)
    throw new Error('Invalid Firebase token issuer')
  if (!payload.sub || payload.sub.length > 128)
    throw new Error('Invalid Firebase token subject')
  if (!payload.exp || payload.exp <= now || !payload.iat || payload.iat > now)
    throw new Error('Expired or invalid Firebase token')

  if (cache.until < Date.now()) {
    try {
      const response = await fetch(
        'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com',
      )
      if (!response.ok)
        throw new Error('Could not load Firebase signing certificates')
      cache = { certs: await response.json(), until: Date.now() + 300000 }
    } catch {
      throw new IdentityError(
        'Firebase verification is temporarily unavailable. Try again shortly.',
        503,
      )
    }
  }
  const certs = cache.certs
  if (!Object.hasOwn(certs, header.kid)) throw new Error('Invalid key')
  const certificate = certs[header.kid]
  if (!certificate) throw new Error('Unknown Firebase signing key')

  const { createPublicKey, verify } = await import('node:crypto')
  const signature = Buffer.from(
    signaturePart.replace(/-/g, '+').replace(/_/g, '/'),
    'base64',
  )
  if (
    !verify(
      'RSA-SHA256',
      Buffer.from(`${headerPart}.${payloadPart}`),
      createPublicKey(certificate),
      signature,
    )
  ) {
    throw new Error('Invalid Firebase token signature')
  }
  return payload
}

let cache = { until: 0 }

export class IdentityError extends Error {
  constructor(message, status) {
    super(message)
    this.status = status
  }
}
