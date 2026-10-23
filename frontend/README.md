# Üretim360 web arayüzü

React/TypeScript/Vite istemcisi. Ayrı API projesi oluşturmaz; bu depodaki NestJS API’yi kullanır.

Tam kurulum, rol akışları, eski arayüz farkları ve deneme adımları: [frontend entegrasyon rehberi](../docs/frontend-integration.md).

- Docker: depo kökünde `docker compose up --build -d` → http://localhost:5173
- Geliştirme: API 3000’de çalışırken bu klasörde `npm ci` ve `npm run dev`
- Derleme: `npm run build`
- İstemci kontrolleri: `npm test`

API adresi tarayıcı için `/api`’dir; Vite veya Nginx aynı origin üzerinden yönlendirir. Şirket/rol bilgisi sunucu oturumundan okunur. Gizli ortam anahtarı veya demo giriş bilgisi istemciye gömülmez.
