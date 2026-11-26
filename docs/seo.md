# Google'da görünürlük (SEO)

## Sitede hazır olanlar

- **Başlık ve açıklama:** `frontend/index.html` — Google sonuçlarında görünen başlık ("Atölye ve Konfeksiyon Üretim Takip Programı | Üretim360") ve açıklama.
- **Tanıtım içeriği HTML'de:** `npm run build` sırasında `frontend/scripts/prerender.mjs`, tanıtım sayfasını (`LandingPage.tsx`) düz HTML olarak `dist/index.html` içine gömer. Arama motorları ve paylaşım önizlemeleri metni JavaScript çalıştırmadan okur; tarayıcıda uygulama yüklenince React bu içeriğin yerine geçer.
- **Yapılandırılmış veri:** `index.html` içindeki `application/ld+json` bloğu Google'a ürünü (`SoftwareApplication`) tanıtır.
- **Paylaşım önizlemesi:** Open Graph etiketleri ve `public/og-image.png` (1200×630). Görseli yeniden üretmek gerekirse logo, başlık ve açıklama aynı düzenle çizilmelidir.
- **`public/robots.txt` ve `public/sitemap.xml`:** Taranacak adresler. Hash ile açılan sayfalar (`#/giris`, `#/kvkk` …) Google için ayrı sayfa değildir; sitemap'te yalnızca ana adres var.
- **Hız:** `frontend/nginx.conf` — içerik adıyla değişen `/assets/` dosyaları bir yıl önbellekte kalır, sayfa her açılışta yenilenir, API yanıtları hiç saklanmaz; metin dosyaları gzip ile sıkıştırılır.

Tanıtım metni değişince `sitemap.xml` içindeki `lastmod` tarihini güncelleyin.

## Veri sorumlusunun yapacakları

1. **Google Search Console:** https://search.google.com/search-console → "Alan adı" türünde `uretim-360.com` ekle. Google'ın verdiği `google-site-verification=...` TXT kaydını Turhost DNS'ine ekle (İsim boş). Doğrulandıktan sonra **Site haritaları** bölümüne `https://uretim-360.com/sitemap.xml` gir; **URL denetimi** ile ana sayfa için "Dizine eklenmesini iste".
2. **Bağlantılar:** LinkedIn profil ve şirket sayfası, Instagram, sektör dernekleri ve firma rehberleri, müşterilerin siteleri.
3. **İçerik:** Atölye sahiplerinin Google'a yazdığı sorulara cevap veren rehber yazılar (ör. "konfeksiyonda günlük üretim nasıl takip edilir", "bant verimliliği nasıl hesaplanır").
4. Yeni alan adlarının sonuçlarda yerleşmesi genellikle 1–3 ay sürer.
