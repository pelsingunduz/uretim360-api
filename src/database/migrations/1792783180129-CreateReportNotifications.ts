import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateReportNotifications1792783180129 implements MigrationInterface {
  name = 'CreateReportNotifications1792783180129';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "notification_preferences" ("user_id" integer NOT NULL, "company_id" integer NOT NULL, "daily_email_enabled" boolean NOT NULL DEFAULT false, "daily_email_time" character varying(5) NOT NULL DEFAULT '18:00', "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "CHK_notification_time" CHECK (daily_email_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'), CONSTRAINT "PK_64c90edc7310c6be7c10c96f675" PRIMARY KEY ("user_id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "notification_jobs" ("id" SERIAL NOT NULL, "company_id" integer NOT NULL, "user_id" integer NOT NULL, "report_date" date NOT NULL, "status" character varying(12) NOT NULL DEFAULT 'pending', "attempts" integer NOT NULL DEFAULT '0', "next_attempt_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "claim_token" uuid, "lease_until" TIMESTAMP WITH TIME ZONE, "report_snapshot" jsonb, "last_error_code" character varying(40), "sent_at" TIMESTAMP WITH TIME ZONE, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "CHK_notification_lease" CHECK ((status = 'processing' AND claim_token IS NOT NULL AND lease_until IS NOT NULL) OR (status <> 'processing' AND claim_token IS NULL AND lease_until IS NULL)), CONSTRAINT "CHK_notification_attempts" CHECK (attempts >= 0 AND attempts <= 3), CONSTRAINT "CHK_notification_job_status" CHECK (status IN ('pending','processing','sent','failed','cancelled')), CONSTRAINT "PK_a9069c02b999ccf3a03b5e7bda9" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_notification_user_created" ON "notification_jobs"  ("company_id", "user_id", "id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_notification_lease" ON "notification_jobs"  ("status", "lease_until") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_notification_due" ON "notification_jobs"  ("status", "next_attempt_at", "id") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_notification_daily_recipient" ON "notification_jobs"  ("company_id", "user_id", "report_date") `,
    );
    await queryRunner.query(
      `ALTER TABLE "notification_preferences" ADD CONSTRAINT "FK_2e5320898546b4d49415eacee48" FOREIGN KEY ("user_id", "company_id") REFERENCES "users"("id","company_id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "notification_jobs" ADD CONSTRAINT "FK_c82cb5dd6f3df4801fc58bb6d8c" FOREIGN KEY ("user_id", "company_id") REFERENCES "users"("id","company_id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "notification_jobs" DROP CONSTRAINT "FK_c82cb5dd6f3df4801fc58bb6d8c"`,
    );
    await queryRunner.query(
      `ALTER TABLE "notification_preferences" DROP CONSTRAINT "FK_2e5320898546b4d49415eacee48"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."UQ_notification_daily_recipient"`,
    );
    await queryRunner.query(`DROP INDEX "public"."IDX_notification_due"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_notification_lease"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_notification_user_created"`,
    );
    await queryRunner.query(`DROP TABLE "notification_jobs"`);
    await queryRunner.query(`DROP TABLE "notification_preferences"`);
  }
}
