import { MigrationInterface, QueryRunner } from 'typeorm';

// Kendi kendine kayıt (onay bekleyen şirket) ve elle takip edilen abonelik alanları.
// Mevcut şirketler "onaylı" ve "süresiz" kabul edilir; davranışları değişmez.
export class AddCompanySignupAndSubscription1792900000000 implements MigrationInterface {
  name = 'AddCompanySignupAndSubscription1792900000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "companies" ADD "approval_status" character varying(20) NOT NULL DEFAULT 'approved'`,
    );
    await queryRunner.query(
      `ALTER TABLE "companies" ADD CONSTRAINT "CHK_companies_approval_status" CHECK ("approval_status" IN ('pending', 'approved', 'rejected'))`,
    );
    await queryRunner.query(
      `ALTER TABLE "companies" ADD "plan" character varying(20) NOT NULL DEFAULT 'unlimited'`,
    );
    await queryRunner.query(
      `ALTER TABLE "companies" ADD CONSTRAINT "CHK_companies_plan" CHECK ("plan" IN ('trial', 'monthly', 'yearly', 'unlimited'))`,
    );
    await queryRunner.query(
      `ALTER TABLE "companies" ADD "subscription_ends_at" TIMESTAMP WITH TIME ZONE`,
    );
    await queryRunner.query(
      `ALTER TABLE "companies" ADD "phone" character varying(30)`,
    );
    await queryRunner.query(
      `ALTER TABLE "companies" ADD "approved_at" TIMESTAMP WITH TIME ZONE`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_companies_approval_status" ON "companies" ("approval_status") `,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX "public"."IDX_companies_approval_status"`,
    );
    await queryRunner.query(
      `ALTER TABLE "companies" DROP COLUMN "approved_at"`,
    );
    await queryRunner.query(`ALTER TABLE "companies" DROP COLUMN "phone"`);
    await queryRunner.query(
      `ALTER TABLE "companies" DROP COLUMN "subscription_ends_at"`,
    );
    await queryRunner.query(
      `ALTER TABLE "companies" DROP CONSTRAINT "CHK_companies_plan"`,
    );
    await queryRunner.query(`ALTER TABLE "companies" DROP COLUMN "plan"`);
    await queryRunner.query(
      `ALTER TABLE "companies" DROP CONSTRAINT "CHK_companies_approval_status"`,
    );
    await queryRunner.query(
      `ALTER TABLE "companies" DROP COLUMN "approval_status"`,
    );
  }
}
