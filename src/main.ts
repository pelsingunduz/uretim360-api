import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { requestLogger } from './common/observability/request-logger';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.use(requestLogger);

  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
    }),
  );

  const config = new DocumentBuilder()
    .setTitle('Üretim360 API')
    .setDescription('Üretim takip uygulaması API dokümantasyonu')
    .setVersion('1.0')
    .addBearerAuth()
    .build();

  if (process.env.SWAGGER_ENABLED !== 'false') SwaggerModule.setup('docs', app, () =>
    SwaggerModule.createDocument(app, config),
  );

  app.enableShutdownHooks();
  await app.listen(process.env.PORT ?? 3000, '0.0.0.0');
}
void bootstrap();
