import { Effect } from 'effect'
import { getRuntime, releaseRuntime } from '../core/runtime'
import { analysisService } from '../services/analysis'
import { emailService } from '../services/email'
import { oauthService } from '../services/oauth'
import { userService } from '../services/user'
import { verifyRecordService } from '../services/verify-record'
import type { Bindings } from '../types'

export async function handleScheduled(
  controller: ScheduledController,
  env: Bindings,
  _ctx: ExecutionContext
): Promise<void> {
  const runtime = getRuntime(env)
  try {
    if (controller.cron === '*/30 * * * *') {
      await runtime.runPromise(analysisService.refreshEchartsCache())
      return
    }
    await runtime.runPromise(
      Effect.all([
        verifyRecordService.clearRecord(),
        userService.resetDaySendCount(),
        emailService.completeReceiveAll(),
        emailService.autoClean(),
        analysisService.refreshEchartsCache(),
        oauthService.clearNoBindOathUser()
      ])
    )
  } finally {
    await releaseRuntime(runtime)
  }
}
