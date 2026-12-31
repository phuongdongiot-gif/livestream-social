import { ExecutionContext, Injectable } from '@nestjs/common';
import { GqlExecutionContext } from '@nestjs/graphql';
import { ThrottlerGuard } from '@nestjs/throttler';

@Injectable()
export class GqlThrottlerGuard extends ThrottlerGuard {
  protected async getTracker(req: Record<string, unknown>): Promise<string> {
    // On authenticated routes (e.g., submitting proofs/links), track per userId
    // so dozens of sales sharing one office Wi-Fi NAT IP never block each other.
    const user = req?.user as { id?: unknown } | undefined;
    if (user && typeof user.id === 'string' && user.id.trim()) {
      return `user:${user.id.trim()}`;
    }

    const headers = (req?.headers ?? {}) as Record<
      string,
      string | string[] | undefined
    >;
    const cfIp = headers['cf-connecting-ip'];
    if (typeof cfIp === 'string' && cfIp.trim()) {
      return cfIp.trim();
    }
    const xff = headers['x-forwarded-for'];
    if (typeof xff === 'string' && xff.trim()) {
      return xff.split(',')[0].trim();
    }
    const ips = req?.ips;
    if (Array.isArray(ips) && typeof ips[0] === 'string' && ips[0]) {
      return ips[0];
    }
    return typeof req?.ip === 'string' && req.ip ? req.ip : 'unknown';
  }

  getRequestResponse(context: ExecutionContext) {
    if (context.getType<string>() === 'graphql') {
      const gqlCtx = GqlExecutionContext.create(context);
      const ctx = gqlCtx.getContext();
      return { req: ctx.req, res: ctx.res };
    }
    const http = context.switchToHttp();
    return { req: http.getRequest(), res: http.getResponse() };
  }
}
