export async function api(path, options = {}) {
  const response = await fetch(`/api${path}`, {
    credentials: 'include',
    headers: options.body ? { 'Content-Type': 'application/json', ...options.headers } : options.headers,
    ...options,
  })
  if (response.status === 204) return null
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    const error = new Error(data.error || data.message || 'No fue posible completar la solicitud.')
    error.status = response.status
    throw error
  }
  return data
}

export const json = (method, body) => ({ method, body: JSON.stringify(body) })
