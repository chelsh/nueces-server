import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  Logger,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger('HTTP');

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest();
    const { method, url, body, headers } = request;
    const userAgent = headers['user-agent'] || '';
    const userId = request.user?.userId || 'anonymous';

    const now = Date.now();

    this.logger.log(`→ ${method} ${url} | User: ${userId} | ${userAgent}`);

    // Body 로깅 (민감한 정보 제외)
    if (body && Object.keys(body).length > 0) {
      const safeBody = { ...body };
      if (safeBody.password) safeBody.password = '***';
      this.logger.debug(`Body: ${JSON.stringify(safeBody)}`);
    }

    return next.handle().pipe(
      tap({
        next: () => {
          const response = context.switchToHttp().getResponse();
          const { statusCode } = response;
          const responseTime = Date.now() - now;

          this.logger.log(
            `← ${method} ${url} | ${statusCode} | ${responseTime}ms | User: ${userId}`,
          );
        },
        error: (error) => {
          const responseTime = Date.now() - now;
          this.logger.error(
            `✗ ${method} ${url} | ${error.status || 500} | ${responseTime}ms | User: ${userId} | Error: ${error.message}`,
          );
        },
      }),
    );
  }
}
