import { firebaseAuth } from './lib/firebase'
export async function api(path, body) {
  const token = await firebaseAuth.currentUser?.getIdToken()
  const response = await fetch('/api/' + path, {
    method: body ? 'POST' : 'GET',
    headers: {
      'Content-Type': 'application/json',
      'X-MPlace': '1',
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: 'no-store',
  })
  const data = await response.json().catch(() => null)
  if (!response.ok || !data)
    throw new Error(data?.error || 'Unable to reach the private library.')
  return data
}
