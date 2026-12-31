import {
  CallHandler,
  ExecutionContext,
  HttpException,
  Injectable,
  Logger,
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
    role?: string;
  };
}

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

@Injectable()
export class ApiLoggingInterceptor implements NestInterceptor {
  private readonly httpLogger = new Logger('HTTP');
  private readonly gqlLogger = new Logger('GraphQL');

  constructor(private readonly monitoringService: MonitoringService) {}

  private isConsoleLoggingEnabled(): boolean {
    if (process.env.CMD_LOG_ENABLED === 'false') return false;
    if (process.env.NODE_ENV === 'test' && process.env.CMD_LOG_ENABLED !== 'true') {
      return false;
    }
    return true;
  }

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const startedAt = Date.now();
    const contextType = context.getType<'http' | 'graphql'>();

    let req: RequestWithUser | undefined;
    let res: Response | undefined;
    let method = 'POST';
    let path = '/';
    let operation: string | null = null;
    let isMutationOrWrite = false;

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
      isMutationOrWrite = opType === 'mutation';
    } else {
      const http = context.switchToHttp();
      req = http.getRequest<RequestWithUser>();
      res = http.getResponse<Response>();
      method = req?.method || 'GET';
      path = (req?.originalUrl || req?.url || '/').split('?')[0];
      isMutationOrWrite = MUTATING_METHODS.has(method.toUpperCase());
    }

    const skipDbTelemetry =
      path === '/api/health' ||
      path.startsWith('/uploads/') ||
      (method === 'GET' && path.startsWith('/api/admin/monitoring'));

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
      (typeof req?.headers?.['cf-connecting-ip'] === 'string'
        ? req.headers['cf-connecting-ip'].trim()
        : null) ||
      (typeof req?.headers?.['x-forwarded-for'] === 'string'
        ? req.headers['x-forwarded-for'].split(',')[0].trim()
        : null) ||
      req?.ip ||
      null;
    const userAgent =
      typeof req?.headers?.['user-agent'] === 'string'
        ? req.headers['user-agent']
        : null;

    const consoleEnabled = this.isConsoleLoggingEnabled();
    const activeLogger =
      contextType === 'graphql' ? this.gqlLogger : this.httpLogger;
    const targetLabel = operation ? `${path} (${operation})` : path;

    if (consoleEnabled && isMutationOrWrite) {
      const actorStart = req?.user?.phone
        ? ` • user=${req.user.phone}`
        : '';
      activeLogger.log(
        `→ ${method} ${targetLabel}${actorStart}${clientIp ? ` • ip=${clientIp}` : ''}`,
      );
    }

    const logOutcomeToCmd = (
      statusCode: number,
      durationMs: number,
      errorMsg: string | null,
    ) => {
      if (!consoleEnabled) return;
      const actor = req?.user?.phone
        ? ` • user=${req.user.phone}${req.user.role ? `(${req.user.role})` : ''}`
        : '';
      const ipPart = clientIp ? ` • ip=${clientIp}` : '';
      const errPart = errorMsg ? ` • err="${errorMsg.slice(0, 180)}"` : '';
      const line = `← ${method} ${targetLabel} ${statusCode} (${durationMs}ms)${actor}${ipPart}${errPart}`;

      if (statusCode >= 500) {
        activeLogger.error(line);
      } else if (statusCode >= 400) {
        activeLogger.warn(line);
      } else {
        activeLogger.log(line);
      }
    };

    return next.handle().pipe(
      tap({
        next: () => {
          const statusCode = extractStatusCode();
          const durationMs = Date.now() - startedAt;
          logOutcomeToCmd(statusCode, durationMs, null);

          if (!skipDbTelemetry) {
            this.monitoringService.recordApiRequest({
              method,
              path,
              operation,
              statusCode,
              durationMs,
              userId: req?.user?.id ?? null,
              userPhone: req?.user?.phone ?? null,
              ip: clientIp,
              userAgent,
              errorMessage: null,
            });
          }
        },
        error: (err: unknown) => {
          const statusCode = extractStatusCode(err);
          const durationMs = Date.now() - startedAt;
          const errorMessage = extractErrorMessage(err);
          logOutcomeToCmd(statusCode, durationMs, errorMessage);

          if (!skipDbTelemetry) {
            this.monitoringService.recordApiRequest({
              method,
              path,
              operation,
              statusCode,
              durationMs,
              userId: req?.user?.id ?? null,
              userPhone: req?.user?.phone ?? null,
              ip: clientIp,
              userAgent,
              errorMessage,
            });
          }
        },
      }),
    );
  }
}
