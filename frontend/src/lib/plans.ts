// Tanıtım sayfasındaki abonelik planları. Fiyatları buradan değiştirin.
// price boşsa (null) "Teklif için tıklayın" gösterilir; tıklanınca teklif isteme e-postası açılır.
// Ödeme şimdilik elle alınır; sistem yöneticisi Şirket Yönetimi'nden bitiş tarihini girer.
export interface Plan {
  id: 'trial' | 'monthly' | 'yearly';
  name: string;
  price: string | null;
  period: string;
  highlight?: boolean;
  features: string[];
}

export const plans: Plan[] = [
  {
    id: 'trial',
    name: 'Deneme',
    price: 'Ücretsiz',
    period: '14 gün',
    features: [
      'Tüm özellikler açık',
      'Kredi kartı gerekmez',
      'Süre bitince kayıtlarınız silinmez',
    ],
  },
  {
    id: 'monthly',
    name: 'Aylık',
    price: null,
    period: 'ay başına',
    highlight: true,
    features: [
      'Sınırsız çalışan hesabı',
      'Sınırsız üretim kaydı ve rapor',
      'Günlük özet e-postası',
      'Her gece şifreli yedek',
    ],
  },
  {
    id: 'yearly',
    name: 'Yıllık',
    price: null,
    period: 'yıl başına',
    features: [
      'Aylık planın tüm özellikleri',
      'Tek ödemeyle bir yıl',
      'Kurulumda birebir destek',
    ],
  },
];

// Planların kısa adları (Şirket Yönetimi ve uyarılarda kullanılır).
export const planLabels: Record<string, string> = {
  trial: 'Deneme',
  monthly: 'Aylık',
  yearly: 'Yıllık',
  unlimited: 'Süresiz',
};
