export type AppErrorCode =
  'NETWORK_ERROR' | 'API_ERROR' | 'VALIDATION_ERROR' | 'STORAGE_UNAVAILABLE' | 'UNEXPECTED_ERROR';

export type AppErrorContext = Record<string, string | number | boolean | undefined>;

export interface SerializedAppError {
  code: AppErrorCode;
  message: string;
  userMessage: string;
  timestamp: string;
  context?: AppErrorContext;
}
