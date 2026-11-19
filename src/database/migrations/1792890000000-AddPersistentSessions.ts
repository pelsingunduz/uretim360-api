import { MigrationInterface, QueryRunner } from 'typeorm';

// "Bu cihazda oturumum açık kalsın" seçilerek açılan oturumları ayırt eder.
export class AddPersistentSessions1792890000000 implements MigrationInterface {
  name = 'AddPersistentSessions1792890000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "sessions" ADD "persistent" boolean NOT NULL DEFAULT false`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "sessions" DROP COLUMN "persistent"`);
  }
}
