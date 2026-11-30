# Şirket ve hesap yönetimi

Bu bölüm API tarafında tamamlanmıştır. Yönetim ekranları ayrı frontend görevleridir.

## Yetki tablosu

| İşlem | systemadmin | companyadmin | employer |
|---|---|---|---|
| Şirket oluştur/listele/güncelle/pasifleştir | Evet | Hayır | Hayır |
| Seçilen şirkete companyadmin oluştur | Evet | Hayır | Hayır |
| Kendi şirketini görüntüle | Şirket hesabı değil | Evet | Evet |
| Şirket kullanıcılarını listele ve görüntüle | Sistem endpoint'leri ayrı | Kendi şirketi | Hayır |
| Employer oluştur/güncelle/pasifleştir | Şirket endpoint'leri ayrı | Kendi şirketi | Hayır |
| Kendi profil adını ve şifresini değiştir | Evet | Evet | Evet |

Companyadmin başka companyadmin'i değiştiremez; rol ve şirket değişikliği endpoint'leri yoktur. Şirket ve kullanıcılar fiziksel olarak silinmez. Pasifleştirme eski üretim kayıtlarını korur.

## Endpoint'ler

| Metot | Yol | Görev |
|---|---|---|
| POST | `/system/companies` | Şirket oluştur |
| GET | `/system/companies` | Şirketleri sayfalı listele |
| GET | `/system/companies/:companyId` | Şirket detayını getir |
| PATCH | `/system/companies/:companyId` | Şirket adını güncelle |
| PATCH | `/system/companies/:companyId/status` | Şirketi aktif/pasif yap |
| POST | `/system/companies/:companyId/admins` | Companyadmin oluştur |
| GET | `/company/me` | Oturumdaki şirketi getir |
| POST | `/company/users` | Employer oluştur |
| GET | `/company/users` | Şirket kullanıcılarını sayfalı listele |
| GET | `/company/users/:userId` | Şirket kullanıcısını getir |
| PATCH | `/company/users/:userId` | Employer ad/e-posta bilgilerini güncelle |
| PATCH | `/company/users/:userId/status` | Employer hesabını aktif/pasif yap |
| PATCH | `/users/me` | Kendi profil adını değiştir |
| POST | `/auth/change-password` | Mevcut şifreyle şifre değiştir |
| POST | `/auth/forgot-password` | Şifre kurtarma e-postası iste |
| GET | `/auth/reset-password?token=...` | E-postanın açtığı yerel yenileme formu |
| POST | `/auth/reset-password` | Tek kullanımlık kodla şifre yenile |

Liste sorguları: `page=1`, `limit=20` (en fazla 100), `search=...`, `isActive=true/false`.

## Örnek gövdeler

Şirket oluşturma/güncelleme:

```json
{ "name": "Örnek Tekstil" }
```

Companyadmin/employer oluşturma:

```json
{
  "name": "Ali Yılmaz",
  "email": "ali@example.com",
  "password": "En-az-12-karakter!"
}
```

İstek `role`, `companyId` veya `isActive` kabul etmez. Rol ve şirket sunucu tarafından atanır; fazladan alanlar 400 döner. E-posta sistem genelinde benzersizdir; tekrar kullanım 409 döner. E-postalar küçük harfe çevrilir, baş ve son boşlukları temizlenir.

Aktiflik:

```json
{ "isActive": false }
```

Employer güncelleme:

```json
{ "name": "Ali Yeni", "email": "ali.yeni@example.com" }
```

Employer e-postası değişirse oturumları ve bekleyen şifre kurtarma kodları iptal edilir. Companyadmin yalnızca employer hesaplarını değiştirebilir. Kendi profil endpoint'i yalnızca `name` kabul eder; e-posta değişikliği bu sürümde kullanıcıya açık değildir.

Şifre değiştirme:

```json
{ "currentPassword": "mevcut-sifre", "newPassword": "Yeni-guclu-sifre-123!" }
```

Başarıda 204 döner ve mevcut oturum dahil bütün oturumlar kapanır. Yeni şifre 12–128 karakter olmalı ve mevcut şifreden farklı olmalıdır. Login işlemi de parolanın eşzamanlı değiştirilmesini kontrol ederek eski şifreyle yeni oturum oluşturulmasını engeller.

## Mailpit ve şifre kurtarma

```sh
docker compose up --build -d api
```

Compose Mailpit'i de başlatır. Yerel posta kutusu: http://localhost:8025

1. Swagger'da `POST /auth/forgot-password` isteğine e-posta gönderin.
2. Hesap uygunsa Mailpit'teki e-postayı açın. Gerçek adrese e-posta gitmez.
3. Bağlantıyı açıp yeni şifreyi iki kez yazın. Alternatif olarak e-postadaki kodu `POST /auth/reset-password` endpoint'ine `token` ve `newPassword` alanlarıyla gönderin.
4. Şifre yenilenince yeniden giriş yapın. Önceki oturumlar geçersizdir.

Kod 15 dakika geçerli ve tek kullanımlıktır. Veritabanında yalnızca SHA-256 özeti saklanır; API kodu cevapta döndürmez. Aynı kodun eşzamanlı iki kullanımı da kullanıcı satırının kilitlenmesiyle engellenir. Yeni kurtarma kodu üretmek öncekini geçersiz kılar. Aynı hesaba en fazla dakikada bir e-posta gönderilir.

Hesap bulunmasa, hesap/şirket pasif olsa veya SMTP gönderimi başarısız olsa aynı genel cevap döner. SMTP hataları token ve şifre içermeyen sunucu loguna kaydedilir. Bu sürümde e-posta için otomatik yeniden gönderim kuyruğu yoktur; başarısız gönderimden sonra yeni istek yapılabilir.

Giriş, şifre değiştirme ve kurtarma POST endpoint'leri aynı IP başına 15 dakikada 20 istek sınırını paylaşır. Sınır aşıldığında 429 ve `Retry-After` döner.

Ortam ayarları `.env.example` içinde bulunur. Bilgisayarda SMTP adresi `localhost:1025`; API container'ında `mailpit:1025` kullanılır. `APP_URL` e-postadaki bağlantının temel adresidir; API portunu değiştirirseniz bunu da güncelleyin. Mailpit, geliştirme için yerel e-posta kutusudur; gerçek SMTP kurulumu ayrı bir dağıtım adımıdır.

## Pasifleştirme ve güvenlik

Şirket pasifleştirilince şirketin bütün oturumları ve kurtarma kodları silinir. Employer hesabı pasifleştirilince o hesabın oturumları/kodları silinir. Tekrar aktifleştirmek eski token'ları geri açmaz. Şirketin geçmiş kullanıcı ve üretim kayıtları korunur.

Servislerde tenant ID'si zorunludur. Şirket kayıtları `id + companyId` ile aranır. Başka şirketteki kayıt için 404 verilir. Roller/kapsamlar istek gövdesinden değiştirilmez. Sistem yetkisi şirket endpoint'lerine otomatik geçiş sağlamaz.

Yönetim endpoint'leri Swagger'da **System companies**, **Company users**, **Profile**, **Passwords** başlıklarında bulunur.

## Kendi kendine kayıt, onay ve abonelik (26.11.2026)

- **Kayıt:** Giriş yapmamış ziyaretçi ana adreste tanıtım sayfasını görür (`frontend/src/pages/LandingPage.tsx`). "Ücretsiz deneyin" → `#/kayit` formu şirket ve o şirketin yöneticisini oluşturur (`POST /auth/register`, IP başına 15 dakikada 20 deneme). Şirket **onay bekler** ve kapalıdır; başvurana "başvurunuz alındı", tüm sistem yöneticilerine "yeni başvuru" e-postası gider. Şifresi doğru olan başvuran giriş yapmaya çalışırsa "inceleniyor" ya da "onaylanmadı" mesajı görür.
- **Onay:** Şirket Yönetimi → "Onay bekleyenler" sekmesi → **Onayla** (14 gün deneme başlar, yöneticiye e-posta) veya **Reddet** (isteğe bağlı açıklamayla e-posta). Onaylanmamış şirket "Aktifleştir" ile açılamaz.
- **Abonelik (elle takip):** Her şirketin planı (Deneme, Aylık, Yıllık, Süresiz) ve son günü vardır. Ödemeyi aldığınızda Şirket Yönetimi → **Abonelik** ile planı ve son günü girin (+1 ay / +3 ay / +1 yıl düğmeleri). Son gün geçince şirket **salt-okunur** olur: kayıtları görür, yeni kayıt giremez ve değişiklik yapamaz (API 402 döner). Bitişe 7 gün kala şirket yöneticisi uygulamada uyarı görür. Sistem yöneticisinin elle açtığı şirketler ve geçişten önceki şirketler "Süresiz"dir.
- **Fiyatlar:** Tanıtım sayfasındaki planlar ve fiyatlar `frontend/src/lib/plans.ts` dosyasındadır; fiyat boşsa "Teklif için tıklayın" görünür ve tıklanınca hazır bir teklif isteme e-postası açılır.
- **Veritabanı:** `AddCompanySignupAndSubscription1792900000000` migration'ı `deploy.sh` ile kendiliğinden uygulanır.
