import { Data } from 'effect';
import type { DrawFailure } from '../draw/draw';

export class DbError extends Data.TaggedError('DbError')<{ readonly cause: unknown }> {}
export class ConfigError extends Data.TaggedError('ConfigError')<{ readonly message: string }> {}
export class CryptoError extends Data.TaggedError('CryptoError')<{ readonly cause: unknown }> {}
export class NotFound extends Data.TaggedError('NotFound')<{ readonly what: string }> {}
export class DrawFailed extends Data.TaggedError('DrawFailed')<{ readonly failure: DrawFailure }> {}
export class AlreadyDrawn extends Data.TaggedError('AlreadyDrawn')<{}> {}
export class NotDrawn extends Data.TaggedError('NotDrawn')<{}> {}
export class EveningLocked extends Data.TaggedError('EveningLocked')<{}> {}
