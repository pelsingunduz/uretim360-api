// Kendi kendine kayıt olan şirketlerin onay durumu.
export enum ApprovalStatus {
  PENDING = 'pending',
  APPROVED = 'approved',
  REJECTED = 'rejected',
}

// Abonelik planı. Ödemeler şimdilik elle takip edilir: sistem yöneticisi planı ve
// bitiş tarihini panelden girer. UNLIMITED (bitiş tarihi yok) mevcut şirketler içindir.
export enum SubscriptionPlan {
  TRIAL = 'trial',
  MONTHLY = 'monthly',
  YEARLY = 'yearly',
  UNLIMITED = 'unlimited',
}

// Onaylanan yeni şirketin ücretsiz deneme süresi.
export const TRIAL_DAYS = 14;

// "2026-12-31" → o günün İstanbul saatiyle son anı. Abonelik bitiş günü dahildir.
export function endOfIstanbulDay(date: string): Date {
  return new Date(`${date}T23:59:59.999+03:00`);
}

// Şirketin aboneliği bitmiş mi? Bitiş tarihi yoksa (süresiz) hiçbir zaman bitmez.
export function subscriptionExpired(
  endsAt: Date | null | undefined,
  now = Date.now(),
): boolean {
  return !!endsAt && endsAt.getTime() < now;
}
