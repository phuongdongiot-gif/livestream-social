import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import * as fs from 'fs';
import helmet from 'helmet';
import * as path from 'path';
import { AppModule } from './app.module';
import { HttpExceptionFilter } from './presentation/filters/http-exception.filter';

const PRIVATE_LAN_ORIGIN_REGEX =
  /^https?:\/\/(localhost|127\.0\.0\.1|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})(:\d+)?$/;

function matchesAllowedCorsOrigin(origin: string, patterns: string[]): boolean {
  for (const pattern of patterns) {
    if (pattern === origin) return true;
    // Support safe wildcard patterns like "https://*.vercel.app"
    if (pattern.includes('*')) {
      const escaped = pattern
        .replace(/[.+?^${}()|[\]\\]/g, '\\$&')
        .replace(/\*/g, '[a-zA-Z0-9-]+');
      if (new RegExp(`^${escaped}$`, 'i').test(origin)) {
        return true;
      }
    }
  }
  return false;
}

export async function configureApp(app: NestExpressApplication) {
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy: false,
    }),
  );

  app.setGlobalPrefix('api');

  const isProd = process.env.NODE_ENV === 'production';
  const corsOrigins = (
    process.env.CORS_ORIGINS || 'http://localhost:3000,http://127.0.0.1:3000'
  )
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.enableCors({
    origin: (
      origin: string | undefined,
      callback: (err: Error | null, allow?: boolean) => void,
    ) => {
      if (!origin || matchesAllowedCorsOrigin(origin, corsOrigins)) {
        return callback(null, true);
      }
      if (!isProd && PRIVATE_LAN_ORIGIN_REGEX.test(origin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'x-mock-ai-scenario',
      'Accept',
    ],
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  app.useGlobalFilters(new HttpExceptionFilter());

  const uploadDir = path.resolve(process.env.UPLOAD_DIR || './uploads');
  fs.mkdirSync(uploadDir, { recursive: true });
  app.useStaticAssets(uploadDir, {
    prefix: '/uploads/',
    setHeaders: (res) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Security-Policy', "default-src 'none'");
    },
  });

  if (!isProd || process.env.ENABLE_SWAGGER === 'true') {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('Livestream Contest Manager API')
      .setDescription(
        'Hệ thống Quản lý & Chấm điểm Tự động Cuộc thi Livestream Facebook & TikTok',
      )
      .setVersion('1.0.0')
      .addBearerAuth()
      .build();

    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup('api/docs', app, document, {
      jsonDocumentUrl: 'api/docs-json',
    });
  }

  return app;
}

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  await configureApp(app);

  const port = Number(process.env.PORT || 4000);
  await app.listen(port);
  const storageDriver = (process.env.STORAGE_DRIVER || 'local').toUpperCase();
  const aiMode =
    process.env.MOCK_AI === 'true'
      ? 'MOCK_AI'
      : `GEMINI LIVE (${process.env.GEMINI_MODEL || 'gemini-3-flash-preview'})`;
  const cacheMode =
    process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
      ? 'Upstash Redis REST'
      : 'Local/In-Memory';

  console.log('');
  console.log('==============================================================');
  console.log(` API running on     : http://localhost:${port}/api`);
  console.log(` GraphQL running on : http://localhost:${port}/graphql`);
  console.log(` Swagger docs at    : http://localhost:${port}/api/docs`);
  console.log(` Storage Driver     : ${storageDriver}`);
  console.log(` AI Vision Engine   : ${aiMode}`);
  console.log(` Cache Layer        : ${cacheMode}`);
  console.log(
    ` CMD Live Logging   : ${process.env.CMD_LOG_ENABLED === 'false' ? 'DISABLED' : 'ENABLED (HTTP, GraphQL, Tasks, Events)'}`,
  );
  console.log('==============================================================');
  console.log('');
}

if (require.main === module) {
  bootstrap();
}
