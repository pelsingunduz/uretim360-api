import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { parseTrustProxyHops } from './common/http/trust-proxy';
import { requestLogger } from './common/observability/request-logger';

// Başlangıç noktası: Node.js bu dosyayı çalıştırır; bootstrap sunucuyu hazırlar ve açar.
async function bootstrap() {
  // AppModule içindeki bölümleri bir araya getir. await, hazırlık bitene kadar bu fonksiyonu bekletir.
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  // Caddy/nginx arkasında gerçek istemci IP'sini kullan (giriş limiti buna bağlı).
  app.set('trust proxy', parseTrustProxyHops(process.env.TRUST_PROXY_HOPS));
  app.use(requestLogger);

  // Bütün isteklerde DTO kurallarını uygula: türleri dönüştür, tanımsız alanları reddet.
  // Örneğin işçi eklerken yalnızca beklenen alanlar kabul edilir; rastgele alan gönderilemez.
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
    }),
  );

  // Swagger, API yollarını görüp istek deneyebileceğin /docs sayfasını oluşturur.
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
  // PORT verilmemişse 3000 kullan. 0.0.0.0, Docker içinden de erişilebilmesini sağlar.
  await app.listen(process.env.PORT ?? 3000, '0.0.0.0');
}
void bootstrap();
