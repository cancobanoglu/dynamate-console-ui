/** How a run's record is worded; shared by the task's header and its details. */
import type { useT } from '../../i18n/context'
import type { RunMetrics } from '../../types'

type Translate = ReturnType<typeof useT>

export function modelOf(run: RunMetrics, t: Translate): string {
  const model = run.model ?? t('task.run.defaultModel')
  return run.model_endpoint ? t('task.run.modelVia', { model, endpoint: run.model_endpoint.name }) : model
}

export function durationOf(run: RunMetrics, t: Translate): string | null {
  if (run.duration_seconds == null) return null
  if (run.duration_seconds < 60) return t('task.run.seconds', { n: run.duration_seconds.toFixed(1) })
  const whole = Math.round(run.duration_seconds)
  return t('task.run.minutes', { minutes: Math.floor(whole / 60), seconds: whole % 60 })
}

export function tokensOf(run: RunMetrics, t: Translate): string | null {
  if (run.input_tokens == null && run.output_tokens == null) return null
  return t('task.run.tokens', { input: count(run.input_tokens), output: count(run.output_tokens) })
}

function count(tokens: number | null): string {
  return tokens == null ? '?' : tokens.toLocaleString('en-US')
}
