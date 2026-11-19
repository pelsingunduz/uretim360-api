// Oturum süreleri. "Hareketsizlik" süresi kullanıldıkça yeniden başlar (kayan oturum);
// "en uzun" süre ise oturum açıldığı andan itibaren hiçbir şekilde aşılamaz.
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
export const SESSION_POLICY = {
  // Ortak/paylaşılan cihaz: 8 saat hareketsiz kalırsa kapanır, en fazla 24 saat açık kalır.
  normal: { idleMs: 8 * HOUR, maxMs: 24 * HOUR },
  // "Bu cihazda oturumum açık kalsın": 30 gün hareketsizlikte kapanır, en fazla 90 gün.
  persistent: { idleMs: 30 * DAY, maxMs: 90 * DAY },
} as const;

export function sessionPolicy(persistent: boolean) {
  return persistent ? SESSION_POLICY.persistent : SESSION_POLICY.normal;
}

// Kalan süre hareketsizlik süresinin yarısının altına düştüyse yeni bitiş zamanını döndürür.
// Her istekte veritabanına yazmamak için yalnızca gerektiğinde uzatılır.
export function extendedExpiry(
  session: { persistent: boolean; createdAt: Date; expiresAt: Date },
  now = Date.now(),
): Date | null {
  const policy = sessionPolicy(session.persistent);
  if (session.expiresAt.getTime() - now > policy.idleMs / 2) return null;
  const next = Math.min(
    now + policy.idleMs,
    session.createdAt.getTime() + policy.maxMs,
  );
  return next > session.expiresAt.getTime() ? new Date(next) : null;
}
