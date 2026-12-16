export const constant = {
  TOKEN_HEADER: 'Authorization',
  VIEW_AS_HEADER: 'X-View-As-User-Id',
  JWT_UID: 'user_id:',
  JWT_TOKEN: 'token:',
  TOKEN_EXPIRE: 60 * 60 * 24 * 30,
  // Bump this number to invalidate every existing login token.
  AUTH_GEN: 1,
  SETTING_VERSION: 300,
  ATTACHMENT_PREFIX: 'attachments/',
  BACKGROUND_PREFIX: 'static/background/',
  ADMIN_ROLE: {
    name: 'admin',
    sendCount: 0,
    sendType: 'count',
    accountCount: 0
  }
} as const
