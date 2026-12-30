import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { randomUUID } from 'node:crypto';
import { json, urlencoded } from 'express';
import type { NextFunction, Request, Response } from 'express';
import { AppModule } from './app.module.js';
import { configureApp } from './configure-app.js';

async function bootstrap() {
  const logger = new Logger('Bootstrap');
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);
  app.enableShutdownHooks();

  const express = app.getHttpAdapter().getInstance();
  const trustProxy = config.get<string>('TRUST_PROXY', '1').trim();
  if (/^\d+$/.test(trustProxy)) {
    express.set('trust proxy', Number(trustProxy));
  } else if (trustProxy === 'true') {
    express.set('trust proxy', 1);
  } else if (trustProxy && trustProxy !== 'false') {
    express.set('trust proxy', trustProxy);
  }

  app.use(json({ limit: '2mb' }));
  app.use(urlencoded({ limit: '2mb', extended: true }));
  app.use((request: Request, response: Response, next: NextFunction) => {
    const suppliedRequestId = request.header('x-request-id');
    const requestId =
      suppliedRequestId && /^[A-Za-z0-9._-]{1,100}$/.test(suppliedRequestId)
        ? suppliedRequestId
        : randomUUID();

    response.setHeader('x-request-id', requestId);
    response.setHeader('x-content-type-options', 'nosniff');
    response.setHeader('x-frame-options', 'DENY');
    response.setHeader('referrer-policy', 'no-referrer');
    response.setHeader('cross-origin-opener-policy', 'same-origin-allow-popups');
    if (config.get<string>('NODE_ENV') === 'production') {
      response.setHeader(
        'strict-transport-security',
        'max-age=31536000; includeSubDomains',
      );
    }
    if (request.path.includes('/auth/')) {
      response.setHeader('cache-control', 'no-store');
    }

    const start = Date.now();
    response.on('finish', () => {
      const duration = Date.now() - start;
      const pathOnly = request.path || request.url.split('?')[0];
      logger.log(
        `[${requestId}] ${request.method} ${pathOnly} ${response.statusCode} - ${duration}ms`,
      );
    });
    next();
  });

  const corsOrigins = config
    .get<string>('CORS_ORIGIN', 'http://localhost:3000,http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  const isProduction = config.get<string>('NODE_ENV') === 'production';
  app.enableCors({
    origin: (
      requestOrigin: string | undefined,
      callback: (err: Error | null, allow?: boolean) => void,
    ) => {
      if (!requestOrigin) return callback(null, true);
      if (corsOrigins.includes(requestOrigin)) {
        return callback(null, true);
      }
      if (!isProduction) {
        try {
          const url = new URL(requestOrigin);
          if (url.hostname === 'localhost' || url.hostname === '127.0.0.1') {
            return callback(null, true);
          }
        } catch {
          // invalid URL
        }
      }
      return callback(null, false);
    },
    credentials: true,
  });
  configureApp(app, config);

  const globalPrefix = config.get<string>('API_PREFIX', 'api/v1');
  const swaggerEnabled =
    !isProduction ||
    config.get<string>('ENABLE_SWAGGER', 'false').toLowerCase() === 'true';

  if (swaggerEnabled) {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('Vị Việt API')
      .setDescription('API backend hệ thống ẩm thực truyền thống Vị Việt')
      .setVersion('1.0')
      .addBearerAuth(
        {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          name: 'Authorization',
          description: 'JWT Access Token',
          in: 'header',
        },
        'JWT-auth',
      )
      .addCookieAuth('vv_access')
      .build();
    SwaggerModule.setup(
      `${globalPrefix}/docs`,
      app,
      SwaggerModule.createDocument(app, swaggerConfig),
    );

    express.get('/', (_req: Request, res: Response) => {
      res.redirect(302, `/${globalPrefix}/docs`);
    });
  } else {
    express.get('/', (_req: Request, res: Response) => {
      res.status(200).json({ status: 'ok' });
    });
  }

  const port = config.get<number>('PORT', 7000);
  await app.listen(port, '0.0.0.0');
  logger.log(`Server đang chạy tại http://localhost:${port}/${globalPrefix}`);
  if (swaggerEnabled) {
    logger.log(`Swagger tại http://localhost:${port}/${globalPrefix}/docs`);
  }
}

await bootstrap();
