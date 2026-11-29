import { Logger, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const config = app.get(ConfigService);

  app.setGlobalPrefix('api');
  app.use(helmet({ contentSecurityPolicy: false }));
  app.useBodyParser('json', { limit: '5mb' }); // شعارات الرعاة تُرسل data URL
  app.enableCors({
    origin: config.get<string>('FRONTEND_URL', 'http://localhost:3000').split(',').map((s) => s.trim()),
    credentials: true,
  });
  // whitelist: يحذف أي حقل غير معرّف في الـ DTO. transform: يحوّل الأنواع
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));

  const swagger = new DocumentBuilder()
    .setTitle('منصة مستقبل الأعمال API')
    .setDescription('توثيق واجهات الـ API. اضغط Authorize وألصق accessToken لتجربة الـ endpoints المحمية.')
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, swagger));

  const port = Number(config.get('PORT', 4000));
  await app.listen(port);
  new Logger('Bootstrap').log(`API: http://localhost:${port}/api  |  Swagger: http://localhost:${port}/docs`);
}
bootstrap();
