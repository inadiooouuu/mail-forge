// ponytail: OpenAPI spec covers core auth, account, and email endpoints; expand admin paths on demand.
export function getOpenApiSpec(serverUrl: string) {
  return {
    openapi: '3.1.0',
    info: {
      title: 'Cloud Mail Worker API',
      version: '1.0.0',
      description: 'TypeScript + Effect v4 + Hono + D1 Mail Worker API'
    },
    servers: [{ url: serverUrl }],
    components: {
      securitySchemes: {
        BearerAuth: {
          type: 'apiKey',
          in: 'header',
          name: 'Authorization'
        }
      }
    },
    paths: {
      '/health': {
        get: {
          summary: 'Health check',
          responses: { '200': { description: 'Healthy' } }
        }
      },
      '/api/login': {
        post: {
          summary: 'User login',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['email', 'password'],
                  properties: {
                    email: { type: 'string' },
                    password: { type: 'string' },
                    token: { type: 'string' }
                  }
                }
              }
            }
          },
          responses: { '200': { description: 'JWT token' } }
        }
      },
      '/api/register': {
        post: {
          summary: 'Register user',
          responses: { '200': { description: 'JWT token' } }
        }
      },
      '/api/account/list': {
        get: {
          summary: 'List mailbox accounts',
          security: [{ BearerAuth: [] }],
          responses: { '200': { description: 'Account list' } }
        }
      },
      '/api/email/list': {
        get: {
          summary: 'List emails',
          security: [{ BearerAuth: [] }],
          responses: { '200': { description: 'Email list' } }
        }
      },
      '/api/email/send': {
        post: {
          summary: 'Send email',
          security: [{ BearerAuth: [] }],
          responses: { '200': { description: 'Sent email' } }
        }
      }
    }
  }
}
