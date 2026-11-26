import { ArrowLeft } from 'lucide-react';
import { legal } from '../lib/legal';

// KVKK md. 10 ve Aydınlatma Yükümlülüğü Tebliği'ne göre hazırlanmış aydınlatma metni.
// Giriş yapmadan da açılır: https://uretim-360.com/#/kvkk
// Kimlik, adres ve iletişim bilgileri lib/legal.ts dosyasındadır.
export default function KvkkPage() {
  const back = () => {
    if (history.length > 1) history.back();
    else location.hash = '';
  };
  return (
    <main className="legal-page">
      <article>
        <button type="button" className="link-button" onClick={back}>
          <ArrowLeft size={15} /> Geri dön
        </button>
        <h1>Kişisel Verilerin Korunması Aydınlatma Metni</h1>
        <p className="legal-meta">Son güncelleme: {legal.updatedAt}</p>

        <p>
          Bu metin, 6698 sayılı Kişisel Verilerin Korunması Kanunu
          (&ldquo;KVKK&rdquo;) 10. maddesi uyarınca, Üretim360 üretim takip
          uygulamasını ({legal.site}) kullanan kişileri, kişisel verilerinin
          nasıl işlendiği hakkında bilgilendirmek için hazırlanmıştır.
        </p>

        <h2>1. Veri sorumlusu</h2>
        <p>
          Veri sorumlusu <strong>{legal.controller}</strong>
          {legal.address ? <>, adres: {legal.address}</> : null}. İletişim:{' '}
          <a href={`mailto:${legal.email}`}>{legal.email}</a>
        </p>

        <h2>2. Kimler için geçerli, hangi roldeyiz?</h2>
        <p>
          Üretim360&rsquo;ı kullanan şirket yöneticileri ve çalışan hesapları
          (&ldquo;kullanıcılar&rdquo;) için, hesap ve kullanım verileri
          bakımından veri sorumlusu olarak hareket ederiz. Bir şirket, sitedeki
          kayıt formuyla başvurabilir; başvuru sistem yöneticisi tarafından
          onaylanmadan hesap kullanılamaz. Çalışan hesaplarını şirket yöneticisi
          açar.
        </p>
        <p>
          Müşteri şirketlerin uygulamaya girdiği <strong>işçi adları</strong> ve{' '}
          <strong>üretim kayıtları</strong> bakımından veri sorumlusu ilgili
          şirkettir; bu verileri yalnızca o şirket adına ve talimatıyla, hizmeti
          sunmak için işleriz (veri işleyen). İşçiler, bu verilerle ilgili bilgi
          ve başvurular için öncelikle çalıştıkları şirkete başvurmalıdır; bize
          gelen başvuruları ilgili şirkete iletiriz.
        </p>

        <h2>3. İşlenen kişisel veriler</h2>
        <ul>
          <li>
            <strong>Kimlik ve iletişim:</strong> ad soyad, e-posta adresi; kayıt
            formunda isteğe bağlı olarak verilen telefon numarası ve şirket adı.
          </li>
          <li>
            <strong>Hesap ve güvenlik:</strong> rol (sistem yöneticisi, şirket
            yöneticisi, çalışan), bağlı olunan şirket, hesabın aktif olup
            olmadığı, şifrenin geri çevrilemez biçimde saklanan özeti, oturum
            anahtarlarının özeti ve süreleri, şifre yenileme/davet
            bağlantılarının özeti, başarısız giriş denemelerini sınırlamak için
            IP adresinin özeti.
          </li>
          <li>
            <strong>İşlem kayıtları:</strong> kullanıcının girdiği, düzelttiği,
            sildiği veya geri aldığı üretim kayıtları ile bu işlemlerin zamanı
            ve gerekçesi (işlem geçmişi).
          </li>
          <li>
            <strong>Tercihler:</strong> günlük özet e-postası tercihi ve
            gönderim saati, gönderilen özetlerin durumu.
          </li>
          <li>
            <strong>Sunucu erişim kayıtları:</strong> siteye erişen cihazın IP
            adresi, erişim zamanı, istenen sayfa adresi ve tarayıcı bilgisi.
          </li>
          <li>
            <strong>Müşteri şirket adına (veri işleyen olarak):</strong> işçi
            adları, hangi işçinin hangi gün, hangi bant ve saat aralığında,
            hangi işlemde kaç adet ürettiği ve kayda eklenen notlar.
          </li>
        </ul>
        <p>
          Uygulama çerez kullanmaz. Tarayıcınızda yalnızca oturumunuzu açık
          tutan anahtar ve üretim formunda son seçtiğiniz bant, işçi, işlem ve
          ürün bilgisi saklanır; &ldquo;Bu cihazda oturumum açık kalsın&rdquo;
          seçilmezse oturum anahtarı sekme kapanınca silinir.
        </p>

        <h2>4. İşleme amaçları ve hukuki sebepler</h2>
        <ul>
          <li>
            Kayıt başvurusunun alınması ve değerlendirilmesi, hesabın açılması,
            girişin sağlanması, üretim kaydı, raporlama ve bildirim
            hizmetlerinin sunulması, abonelik süresinin takibi &mdash;{' '}
            <em>
              bir sözleşmenin kurulması veya ifasıyla doğrudan ilgili olması
              (KVKK md. 5/2-c)
            </em>
            .
          </li>
          <li>
            Davet, şifre yenileme ve tercih edilen günlük özet e-postalarının
            gönderilmesi &mdash; <em>sözleşmenin ifası (md. 5/2-c)</em>.
          </li>
          <li>
            Hesap güvenliği, yetkisiz erişimin ve kötüye kullanımın önlenmesi,
            kayıtlarda kimin neyi değiştirdiğinin izlenebilmesi, hataların
            giderilmesi ve veri kaybına karşı yedekleme &mdash;{' '}
            <em>
              temel hak ve özgürlüklere zarar vermemek kaydıyla veri
              sorumlusunun meşru menfaati (md. 5/2-f)
            </em>
            .
          </li>
          <li>
            Mevzuattan doğan yükümlülüklerin yerine getirilmesi ve olası
            uyuşmazlıklarda hakların korunması &mdash;{' '}
            <em>
              hukuki yükümlülük ve bir hakkın tesisi, kullanılması veya
              korunması (md. 5/2-ç ve 5/2-e)
            </em>
            .
          </li>
        </ul>

        <h2>5. Toplama yöntemi</h2>
        <p>
          Kişisel veriler, elektronik ortamda; sitedeki kayıt formuyla,
          hesabınızı açan yönetici tarafından, sizin uygulamaya girdiğiniz
          bilgilerle ve uygulamayı kullanırken sunucu tarafından otomatik olarak
          oluşturulan kayıtlarla toplanır.
        </p>

        <h2>6. Aktarılan taraflar ve yurt dışına aktarım</h2>
        <p>
          Kişisel veriler satılmaz, pazarlama amacıyla paylaşılmaz. Hizmetin
          sunulabilmesi için yalnızca aşağıdaki hizmet sağlayıcılara, gerekli
          olduğu ölçüde aktarılır:
        </p>
        <ul>
          <li>
            <strong>Hetzner Online GmbH (Almanya)</strong> &mdash; uygulamanın,
            veritabanının ve sunucu yedeklerinin barındırıldığı sunucu hizmeti.
          </li>
          <li>
            <strong>Brevo (Sendinblue SAS, Fransa)</strong> &mdash; davet, şifre
            yenileme ve günlük özet e-postalarının gönderimi (alıcı adı, e-posta
            adresi ve e-postanın içeriği).
          </li>
          <li>
            <strong>Apple (iCloud)</strong> &mdash; veritabanı yedeklerinin ek
            bir kopyasının saklanması. Bu yedekler, yalnızca veri sorumlusunda
            bulunan bir anahtarla açılabilecek şekilde şifrelenmiştir; hizmet
            sağlayıcı içeriklerini okuyamaz.
          </li>
          <li>
            Kanunen yetkili kamu kurum ve kuruluşları ile yargı mercileri
            &mdash; yalnızca hukuken zorunlu olduğu hallerde.
          </li>
        </ul>
        <p>
          Bu hizmet sağlayıcıların sunucuları yurt dışında bulunduğundan,
          aktarım KVKK&rsquo;nın 9. maddesinde öngörülen usul ve güvencelere
          uygun olarak gerçekleştirilir.
        </p>

        <h2>7. Saklama süreleri</h2>
        <ul>
          <li>
            Hesap bilgileri ve işlem kayıtları, hesap ve hizmet ilişkisi devam
            ettiği sürece; hesabın kapatılmasının ardından, yasal saklama
            yükümlülükleri saklı kalmak kaydıyla en geç 1 yıl içinde silinir
            veya anonim hale getirilir.
          </li>
          <li>
            Oturum anahtarları oturum süresince (en fazla 24 saat; &ldquo;Bu
            cihazda oturumum açık kalsın&rdquo; seçiliyse en fazla 90 gün),
            şifre yenileme bağlantıları en fazla 72 saat geçerlidir.
          </li>
          <li>Sunucu erişim kayıtları yaklaşık 14 gün saklanır.</li>
          <li>
            Veritabanı yedekleri sunucuda 30 gün, şifreli ek kopyaları en fazla
            1 yıl saklanır.
          </li>
        </ul>

        <h2>8. KVKK 11. madde kapsamındaki haklarınız</h2>
        <p>Veri sorumlusuna başvurarak:</p>
        <ul>
          <li>kişisel verilerinizin işlenip işlenmediğini öğrenme,</li>
          <li>işlenmişse buna ilişkin bilgi talep etme,</li>
          <li>
            işlenme amacını ve amacına uygun kullanılıp kullanılmadığını
            öğrenme,
          </li>
          <li>
            yurt içinde veya yurt dışında aktarıldığı üçüncü kişileri bilme,
          </li>
          <li>
            eksik veya yanlış işlenmişse düzeltilmesini isteme ve bunun
            aktarıldığı üçüncü kişilere bildirilmesini isteme,
          </li>
          <li>
            KVKK 7. maddedeki şartlar çerçevesinde silinmesini veya yok
            edilmesini isteme ve bunun aktarıldığı üçüncü kişilere
            bildirilmesini isteme,
          </li>
          <li>
            münhasıran otomatik sistemlerle analiz edilmesi sonucu aleyhinize
            bir sonuç ortaya çıkmasına itiraz etme,
          </li>
          <li>
            kanuna aykırı işlenmesi sebebiyle zarara uğramanız halinde zararın
            giderilmesini talep etme
          </li>
        </ul>
        <p>haklarına sahipsiniz.</p>

        <h2>9. Başvuru</h2>
        <p>
          Başvurularınızı, kimliğinizi doğrulayabilmemiz için hesabınızda
          kayıtlı e-posta adresinizden{' '}
          <a href={`mailto:${legal.email}`}>{legal.email}</a> adresine
          {legal.address ? (
            <> veya yazılı olarak yukarıdaki adrese</>
          ) : null}{' '}
          iletebilirsiniz. Başvurular, talebin niteliğine göre en kısa sürede ve
          en geç 30 gün içinde ücretsiz olarak sonuçlandırılır.
        </p>
      </article>
    </main>
  );
}
