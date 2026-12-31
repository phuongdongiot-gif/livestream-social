import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';

export interface UnifiedErrorResponse {
  statusCode: number;
  error: string;
  message: string | string[];
  path: string;
  timestamp: string;
}

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    // Let Apollo Server handle GraphQL exceptions cleanly with standard GraphQL error formatting
    if (host.getType() !== 'http') {
      throw exception;
    }

    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let statusCode = HttpStatus.INTERNAL_SERVER_ERROR;
    let error = 'Internal Server Error';
    let message: string | string[] = 'Đã xảy ra lỗi hệ thống. Vui lòng thử lại sau.';

    if (exception instanceof HttpException) {
      statusCode = exception.getStatus();
      const exceptionResponse = exception.getResponse();

      if (typeof exceptionResponse === 'string') {
        message = exceptionResponse;
        error = exception.name;
      } else if (typeof exceptionResponse === 'object' && exceptionResponse !== null) {
        const resObj = exceptionResponse as Record<string, unknown>;
        message =
          (resObj.message as string | string[]) ||
          exception.message ||
          'Yêu cầu không hợp lệ';
        error = (resObj.error as string) || exception.name;
      }
    } else if (exception instanceof Error) {
      this.logger.error(
        `Unhandled exception on ${request.method} ${request.url}: ${exception.message}`,
        exception.stack,
      );
    }

    const body: UnifiedErrorResponse = {
      statusCode,
      error,
      message,
      path: request.url,
      timestamp: new Date().toISOString(),
    };

    // Log guard/pipe/404 rejections (401/403/404/429/400) that occur before interceptors run
    if (
      process.env.CMD_LOG_ENABLED !== 'false' &&
      (process.env.NODE_ENV !== 'test' || process.env.CMD_LOG_ENABLED === 'true') &&
      statusCode >= 400
    ) {
      const msgText = Array.isArray(message) ? message.join('; ') : message;
      const ip =
        (typeof request.headers['cf-connecting-ip'] === 'string'
          ? request.headers['cf-connecting-ip'].trim()
          : null) ||
        (typeof request.headers['x-forwarded-for'] === 'string'
          ? request.headers['x-forwarded-for'].split(',')[0].trim()
          : null) ||
        request.ip ||
        '-';
      if (statusCode >= 500) {
        this.logger.error(
          `✖ ${request.method} ${request.url} ${statusCode} • ip=${ip} • ${msgText}`,
        );
      } else {
        this.logger.warn(
          `⚠ ${request.method} ${request.url} ${statusCode} • ip=${ip} • ${msgText}`,
        );
      }
    }

    response.status(statusCode).json(body);
  }
}
