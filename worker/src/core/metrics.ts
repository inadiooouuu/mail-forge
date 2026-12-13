import { Metric } from 'effect'

export const httpRequestsTotal = Metric.counter('http_requests_total', {
  description: 'Total number of HTTP requests handled'
})

export const httpRequestDuration = Metric.histogram('http_request_duration_ms', {
  description: 'HTTP request duration in milliseconds',
  boundaries: [1, 5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000]
})

export const dbQueriesTotal = Metric.counter('db_queries_total', {
  description: 'Total number of D1 queries executed'
})

export const storageUploadsTotal = Metric.counter('storage_uploads_total', {
  description: 'Total number of files uploaded to storage'
})

export const emailsProcessedTotal = Metric.counter('emails_processed_total', {
  description: 'Total number of inbound/outbound emails processed'
})
