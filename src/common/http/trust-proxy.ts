// Uygulama ters vekil sunucuların (Caddy, nginx) arkasında çalışırken
// request.ip normalde son vekilin adresi olur. Bu durumda IP başına giriş
// limiti bütün kullanıcıları tek bir kişi gibi sayar. TRUST_PROXY_HOPS, API'nin
// önünde kaç vekil olduğunu söyler; Express o kadar X-Forwarded-For adımına
// güvenir ve gerçek istemci adresini request.ip olarak verir.
//
// Boş veya 0: hiçbir başlığa güvenilmez (API doğrudan internete açıksa doğru
// ayar budur; aksi halde istemci X-Forwarded-For ile IP uydurabilir).
const MAX_HOPS = 5;

export function parseTrustProxyHops(value: string | undefined): number {
  if (value === undefined || value.trim() === '') return 0;
  if (!/^\d+$/.test(value.trim())) {
    throw new Error(
      `TRUST_PROXY_HOPS 0-${MAX_HOPS} arasında tam sayı olmalı; gelen değer: "${value}"`,
    );
  }
  const hops = Number(value.trim());
  if (hops > MAX_HOPS) {
    throw new Error(
      `TRUST_PROXY_HOPS en fazla ${MAX_HOPS} olabilir; gelen değer: ${hops}`,
    );
  }
  return hops;
}
