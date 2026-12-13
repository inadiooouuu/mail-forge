import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

const cfMock = fileURLToPath(new URL('./test/mocks/cloudflare.ts', import.meta.url))

export default defineConfig({
  resolve: {
    alias: {
      'cloudflare:email': cfMock,
      'cloudflare:workers': cfMock
    }
  },
  test: {
    environment: 'node',
    include: ['test/**/*.test.ts']
  }
})
