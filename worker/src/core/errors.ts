import { Cause, Schema } from 'effect'

export class ValidationError extends Schema.TaggedError<ValidationError>()('ValidationError', {
  message: Schema.String
}) {}

export class NotFoundError extends Schema.TaggedError<NotFoundError>()('NotFoundError', {
  message: Schema.String
}) {}

export class ConflictError extends Schema.TaggedError<ConflictError>()('ConflictError', {
  message: Schema.String
}) {}

export class UnauthorizedError extends Schema.TaggedError<UnauthorizedError>()('UnauthorizedError', {
  message: Schema.String
}) {}

export class ForbiddenError extends Schema.TaggedError<ForbiddenError>()('ForbiddenError', {
  message: Schema.String
}) {}

export class DatabaseError extends Schema.TaggedError<DatabaseError>()('DatabaseError', {
  message: Schema.String,
  retryable: Schema.optional(Schema.Boolean)
}) {}

export class StorageError extends Schema.TaggedError<StorageError>()('StorageError', {
  message: Schema.String
}) {}

export class ExternalServiceError extends Schema.TaggedError<ExternalServiceError>()('ExternalServiceError', {
  message: Schema.String
}) {}

export class ConfigError extends Schema.TaggedError<ConfigError>()('ConfigError', {
  message: Schema.String
}) {}

export type AppError =
  | ValidationError
  | NotFoundError
  | ConflictError
  | UnauthorizedError
  | ForbiddenError
  | DatabaseError
  | StorageError
  | ExternalServiceError
  | ConfigError
  | Cause.TimeoutError

export const statusOf = (error: AppError): number => {
  switch (error._tag) {
    case 'ValidationError':
      return 400
    case 'UnauthorizedError':
      return 401
    case 'ForbiddenError':
      return 403
    case 'NotFoundError':
      return 404
    case 'ConflictError':
      return 409
    case 'ExternalServiceError':
    case 'DatabaseError':
      return 502
    case 'TimeoutError':
      return 504
    case 'StorageError':
    case 'ConfigError':
      return 500
  }
}

export const messageOf = (error: AppError): string => error.message
