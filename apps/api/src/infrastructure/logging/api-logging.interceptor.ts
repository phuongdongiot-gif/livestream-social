import {
  CallHandler,
  ExecutionContext,
  HttpException,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { GqlExecutionContext } from '@nestjs/graphql';
import { Request, Response } from 'express';
import { Observable, tap } from 'rxjs';
import { MonitoringService } from '../../application/monitoring/monitoring.service';

interface RequestWithUser extends Request {
  user?: {
    id?: string;
    phone?: string;
  };
}

@Injectable()
export class ApiLoggingInterceptor implements NestInterceptor {
  constructor(private readonly monitoringService: MonitoringService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const startedAt = Date.now();
    const contextType = context.getType<'http' | 'graphql'>();

    let req: RequestWithUser | undefined;
    let res: Response | undefined;
    let method = 'POST';
    let path = '/';
    let operation: string | null = null;

    if (contextType === 'graphql') {
      const gqlCtx = GqlExecutionContext.create(context);
      const ctx = gqlCtx.getContext<{ req?: RequestWithUser; res?: Response }>();
      req = ctx?.req;
      res = ctx?.res;
      const info = gqlCtx.getInfo<{
        operation?: { operation?: string };
        fieldName?: string;
      }>();
      const opType = info?.operation?.operation ?? 'query';
      const fieldName = info?.fieldName ?? 'unknown';
      method = 'GQL';
      path = '/graphql';
      operation = `${opType}:${fieldName}`;
    } else {
      const http = context.switchToHttp();
      req = http.getRequest<RequestWithUser>();
      res = http.getResponse<Response>();
      method = req?.method || 'GET';
      path = (req?.originalUrl || req?.url || '/').split('?')[0];
    }

    // Skip noisy health checks, static uploads, and monitoring page's own GET queries
    if (
      path === '/api/health' ||
      path.startsWith('/uploads/') ||
      (method === 'GET' && path.startsWith('/api/admin/monitoring'))
    ) {
      return next.handle();
    }

    const extractErrorMessage = (err: unknown): string => {
      if (err instanceof HttpException) {
        const resp = err.getResponse();
        if (typeof resp === 'string') return resp;
        if (resp && typeof resp === 'object' && 'message' in resp) {
          const msg = (resp as { message?: unknown }).message;
          return Array.isArray(msg) ? msg.join('; ') : String(msg);
        }
        return err.message;
      }
      if (err instanceof Error) return err.message;
      return String(err);
    };

    const extractStatusCode = (err?: unknown): number => {
      if (err instanceof HttpException) {
        return err.getStatus();
      }
      if (err) return 500;
      return res?.statusCode || 200;
    };

    const clientIp =
      (typeof req?.headers?.['x-forwarded-for'] === 'string'
        ? req.headers['x-forwarded-for'].split(',')[0].trim()
        : null) ||
      req?.ip ||
      null;
    const userAgent =
      typeof req?.headers?.['user-agent'] === 'string'
        ? req.headers['user-agent']
        : null;

    return next.handle().pipe(
      tap({
        next: () => {
          this.monitoringService.recordApiRequest({
            method,
            path,
            operation,
            statusCode: extractStatusCode(),
            durationMs: Date.now() - startedAt,
            userId: req?.user?.id ?? null,
            userPhone: req?.user?.phone ?? null,
            ip: clientIp,
            userAgent,
            errorMessage: null,
          });
        },
        error: (err: unknown) => {
          this.monitoringService.recordApiRequest({
            method,
            path,
            operation,
            statusCode: extractStatusCode(err),
            durationMs: Date.now() - startedAt,
            userId: req?.user?.id ?? null,
            userPhone: req?.user?.phone ?? null,
            ip: clientIp,
            userAgent,
            errorMessage: extractErrorMessage(err),
          });
        },
      }),
    );
  }
}
