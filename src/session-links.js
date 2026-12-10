// Keep the bearer token out of HTTP paths, query strings and external QR services.
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function makeInviteUrl(token, origin = location.origin) {
  if (typeof token !== 'string' || !uuid.test(token)) throw Error('The session returned an invalid invitation.')
  const url = new URL('/join/', origin)
  if (!['https:', 'http:'].includes(url.protocol)) throw Error('Open the studio on a web address to share an invitation.')
  url.hash = 'invite=' + token.toLowerCase()
  return url.href
}

export function readInviteToken(hash) {
  if (typeof hash !== 'string' || !hash.startsWith('#invite=')) return null
  const token=hash.slice('#invite='.length)
  return uuid.test(token) ? token.toLowerCase() : null
}
