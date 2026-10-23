import { isEmail } from 'class-validator';
import dataSource from '../data-source';
import { User } from '../../modules/users/entities/user.entity';
import { UserRole } from '../../modules/users/enums/user-role.enum';
import { hashPassword } from '../../common/security/password';

async function seedSystemAdmin(): Promise<void> {
  await dataSource.initialize();

  try {
    await dataSource.transaction('SERIALIZABLE', async (manager) => {
      const users = manager.getRepository(User);
      const exists = await users.existsBy({ role: UserRole.SYSTEM_ADMIN });

      if (exists) {
        console.log('Systemadmin zaten var; değişiklik yapılmadı.');
        return;
      }

      const name = process.env.SEED_ADMIN_NAME?.trim();
      const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
      const password = process.env.SEED_ADMIN_PASSWORD;

      if (!name || name.length > 100) {
        throw new Error('SEED_ADMIN_NAME 1–100 karakter olmalı.');
      }
      if (!email || email.length > 254 || !isEmail(email)) {
        throw new Error('SEED_ADMIN_EMAIL geçerli bir e-posta olmalı.');
      }
      if (!password || password.length < 12 || password.length > 128) {
        throw new Error('SEED_ADMIN_PASSWORD 12–128 karakter olmalı.');
      }
      if (await users.existsBy({ email })) {
        throw new Error('Bu e-posta başka bir kullanıcıya ait; rolü değiştirilmedi.');
      }

      const user = users.create({
        name,
        email,
        passwordHash: await hashPassword(password),
        role: UserRole.SYSTEM_ADMIN,
        companyId: null,
        isActive: true,
      });

      await users.save(user);
      console.log('Systemadmin kullanıcısı oluşturuldu.');
    });
  } finally {
    await dataSource.destroy();
  }
}

void seedSystemAdmin().catch((error: unknown) => {
  const code = (error as { driverError?: { code?: string } }).driverError?.code;
  if (code === '40001' || code === '23505') {
    console.error('Eşzamanlı bir değişiklik oluştu; seed komutunu tekrar çalıştırın.');
  } else {
    console.error(error instanceof Error ? error.message : 'Seed çalıştırılamadı.');
  }
  process.exitCode = 1;
});
