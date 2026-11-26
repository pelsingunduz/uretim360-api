# KVKK: belgeler ve yapılacaklar

- **Aydınlatma metni (kullanıcılar için):** uygulamada `https://uretim-360.com/#/kvkk`. Kaynak: `frontend/src/pages/KvkkPage.tsx`; veri sorumlusu bilgileri `frontend/src/lib/legal.ts`. Giriş ekranından, kenar menüden ve Profil sayfasından bağlantı verilir.
- **Veri işleme sözleşmesi (müşteri şirketlerle):** [veri-isleme-sozlesmesi.md](veri-isleme-sozlesmesi.md) taslağı.

Metinler kodun gerçekte işlediği verilere göre hazırlanmıştır (26.11.2026). Uygulama yeni bir kişisel veri toplamaya, yeni bir hizmet sağlayıcı kullanmaya veya saklama süresini değiştirmeye başlarsa iki belge de güncellenmelidir.

## Veri sorumlusunun yapması gerekenler

1. **Adres:** `frontend/src/lib/legal.ts` içindeki `address` alanını doldur (yazılı başvurular için). Boşken metinde adres satırı görünmez.
2. **Yurt dışına aktarım (KVKK md. 9):** Hetzner (Almanya), Brevo (Fransa) ve Apple iCloud'a veri aktarılıyor. Kişisel Verileri Koruma Kurulu'nun yayımladığı **standart sözleşme** ile her sağlayıcıyla sözleşme yapılmalı ve imzadan sonra **5 iş günü içinde Kurul'a bildirilmelidir**. Bu iş bir hukukçuyla yürütülmeli. Alternatif: sunucu ve yedekleri Türkiye'ye taşımak.
3. **VERBİS:** Yıllık çalışan sayısı 50'den, yıllık mali bilanço toplamı 100 milyon TL'den az olan ve ana faaliyeti özel nitelikli veri işlemek olmayan veri sorumluları kayıttan muaftır. Güncel eşikleri kontrol et.
4. **Sunucu erişim kayıtları:** Metinde "yaklaşık 14 gün" yazıyor. Sunucuda `cat /etc/logrotate.d/nginx` ile `rotate` değerini doğrula; farklıysa metni güncelle.
5. **Silme talepleri:** Uygulamada hesap ve tanımlar pasifleştirilebilir ama silinemez. Bir silme başvurusu gelirse kayıt bütünlüğü bozulmasın diye kişinin adı ve e-postası veritabanında anonimleştirilmeli (ör. "Silinmiş kullanıcı #12"). Gerekirse bunun için bir yönetim komutu eklenebilir.
6. **Başvuru adresi:** Şimdilik `pelsingunduz@icloud.com`. İleride `kvkk@uretim-360.com` gibi bir adrese geçilirse bu adresin gerçekten e-posta alabildiğinden emin ol (MX kaydı ve yönlendirme) ve `legal.ts`'i güncelle.
