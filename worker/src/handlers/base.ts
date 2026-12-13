import type { Context } from 'hono'
import { Effect } from 'effect'
import { ValidationError } from '../core/errors'

export const readJson = (c: Context): Effect.Effect<unknown, ValidationError> =>
  Effect.tryPromise({
    try: () => c.req.json(),
    catch: () => new ValidationError({ message: 'Invalid JSON body' })
  })
