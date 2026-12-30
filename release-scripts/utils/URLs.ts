/**
 * Store publishing API base URLs constructed via `.join('')` to prevent URL mangling.
 */

export const CWS_OAUTH_TOKEN_URL = ['https://', 'oauth2.', 'googleapis.', 'com', '/token'].join('')

export const CWS_OAUTH_SCOPE_URL = [
  'https://',
  'www.',
  'googleapis.',
  'com',
  '/auth/chromewebstore',
].join('')

export const CWS_UPLOAD_BASE_URL = [
  'https://',
  'chromewebstore.',
  'googleapis.',
  'com',
  '/upload/v2/',
].join('')

export const CWS_API_BASE_URL = ['https://', 'chromewebstore.', 'googleapis.', 'com', '/v2/'].join(
  '',
)

export const EDGE_API_BASE_URL = [
  'https://',
  'api.',
  'addons.',
  'microsoftedge.',
  'microsoft.',
  'com',
  '/v1/products/',
].join('')

export const AMO_API_BASE_URL = ['https://', 'addons.', 'mozilla.', 'org', '/api/v5/addons'].join(
  '',
)