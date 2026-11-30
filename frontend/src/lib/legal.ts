// KVKK Aydınlatma Metni'nde (pages/KvkkPage.tsx) görünen veri sorumlusu bilgileri.
// Değiştirdiğinizde updatedAt tarihini de güncelleyin.
export const legal = {
  controller: 'Pelşin Gündüz',
  // Yazılı başvurular için açık adres. Boşsa metinde adres satırı gösterilmez.
  address: '',
  email: 'pelsingunduz@icloud.com',
  site: 'https://uretim-360.com',
  updatedAt: '26.11.2026',
};

// Tıklanınca kişinin e-posta uygulamasında konusu ve metni hazır bir taslak açan bağlantı.
// Satır sonları \r\n yazılır; Apple Mail, Outlook ve Gmail hepsi doğru gösterir.
export function mailDraft(subject: string, lines: string[]): string {
  const body = lines.join('\r\n');
  return `mailto:${legal.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

// "Teklif isteyin" düğmesinin ve "Teklif için tıklayın" bağlantısının hazır e-posta taslağı.
export function priceRequestDraft(planName: string): string {
  return mailDraft(`Üretim360 ${planName} plan teklif talebi`, [
    'Merhaba,',
    '',
    `Üretim360 ${planName} plan için teklif almak istiyorum.`,
    '',
    'Şirket / atölye adı: ',
    'Yaklaşık çalışan sayısı: ',
    'Bant sayısı: ',
    'Telefon: ',
    '',
    'Teşekkürler.',
  ]);
}
