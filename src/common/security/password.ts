import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

function deriveKey(password: string, salt: string): Promise<Buffer> {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(
      password,
      salt,
      64,
      { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 },
      (error, key) => (error ? reject(error) : resolve(key)),
    );
  });
}

// Şifreyi düz metin saklamıyoruz. Her şifreye rastgele salt ekleyip scrypt özeti üretiyoruz.
// Salt gizli bir ikinci şifre değildir; aynı şifrelerin farklı özetler üretmesini sağlar.
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString('hex');
  const hash = await deriveKey(password, salt);
  return `scrypt:${salt}:${hash.toString('hex')}`;
}

export async function verifyPassword(
  password: string,
  storedHash: string,
): Promise<boolean> {
  const parts = storedHash.split(':');
  const [algorithm, salt, hash] = parts;
  if (
    parts.length !== 3 ||
    algorithm !== 'scrypt' ||
    !/^[a-f0-9]{32}$/.test(salt) ||
    !/^[a-f0-9]{128}$/.test(hash)
  ) {
    return false;
  }

  const actual = await deriveKey(password, salt);
  const expected = Buffer.from(hash, 'hex');
  return timingSafeEqual(actual, expected);
}
