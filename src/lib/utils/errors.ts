import type { AppErrorCode, AppErrorContext, SerializedAppError } from '@/types';

const DEFAULT_USER_MESSAGES: Record<AppErrorCode, string> = {
  NETWORK_ERROR: 'Unable to reach the scanner backend API. Ensure the backend server is running.',
  API_ERROR: 'The scanner backend rejected the request or encountered an error.',
  VALIDATION_ERROR: 'The provided input is invalid.',
  STORAGE_UNAVAILABLE: 'Local browser storage is unavailable in this session.',
  UNEXPECTED_ERROR: 'An unexpected error occurred.',
};

export interface AppErrorOptions {
  code: AppErrorCode;
  message: string;
  userMessage?: string;
  context?: AppErrorContext;
  cause?: unknown;
}

export class AppError extends Error {
  public readonly code: AppErrorCode;
  public readonly userMessage: string;
  public readonly timestamp: string;
  public readonly context: AppErrorContext | undefined;

  constructor(options: AppErrorOptions) {
    super(options.message, options.cause !== undefined ? { cause: options.cause } : undefined);
    this.name = 'AppError';
    this.code = options.code;
    this.userMessage = options.userMessage ?? DEFAULT_USER_MESSAGES[options.code];
    this.timestamp = new Date().toISOString();
    this.context = options.context;
  }

  public toJSON(): SerializedAppError {
    return {
      code: this.code,
      message: this.message,
      userMessage: this.userMessage,
      timestamp: this.timestamp,
      ...(this.context !== undefined ? { context: this.context } : {}),
    };
  }
}

export function normalizeError(
  error: unknown,
  fallbackCode: AppErrorCode = 'UNEXPECTED_ERROR'
): AppError {
  if (error instanceof AppError) {
    return error;
  }

  if (error instanceof Error) {
    return new AppError({
      code: fallbackCode,
      message: error.message || DEFAULT_USER_MESSAGES[fallbackCode],
      userMessage: error.message || DEFAULT_USER_MESSAGES[fallbackCode],
      cause: error,
    });
  }

  return new AppError({
    code: fallbackCode,
    message:
      typeof error === 'string' && error.length > 0 ? error : DEFAULT_USER_MESSAGES[fallbackCode],
    cause: error,
  });
}
