import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateProductionTracking1792774138500 implements MigrationInterface {
  name = 'CreateProductionTracking1792774138500';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "production_records" ("id" SERIAL NOT NULL, "company_id" integer NOT NULL, "production_date" date NOT NULL, "production_line_id" integer NOT NULL, "worker_id" integer NOT NULL, "operation_id" integer NOT NULL, "time_slot_id" integer NOT NULL, "product_id" integer NOT NULL, "quantity" integer NOT NULL, "note" character varying(500) NOT NULL DEFAULT '', "definition_snapshot" jsonb NOT NULL, "version" integer NOT NULL DEFAULT '1', "create_request_id" uuid NOT NULL, "create_request_hash" character varying(64) NOT NULL, "created_by_id" integer NOT NULL, "updated_by_id" integer NOT NULL, "deleted_by_id" integer, "deleted_at" TIMESTAMP WITH TIME ZONE, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "CHK_production_deletion" CHECK ((deleted_at IS NULL AND deleted_by_id IS NULL) OR (deleted_at IS NOT NULL AND deleted_by_id IS NOT NULL)), CONSTRAINT "CHK_production_version" CHECK (version > 0), CONSTRAINT "CHK_production_quantity" CHECK (quantity >= 0), CONSTRAINT "PK_38d4f7e2c6b6ca67d35dd934cee" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_production_active_combination" ON "production_records"  ("company_id", "production_date", "production_line_id", "worker_id", "operation_id", "time_slot_id", "product_id") WHERE "deleted_at" IS NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_production_company_date" ON "production_records"  ("company_id", "production_date", "id") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_production_request" ON "production_records"  ("company_id", "create_request_id") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_production_company_id" ON "production_records"  ("company_id", "id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "production_audit" ("id" SERIAL NOT NULL, "company_id" integer NOT NULL, "record_id" integer NOT NULL, "actor_id" integer NOT NULL, "action" character varying(20) NOT NULL, "reason" character varying(500) NOT NULL, "before_state" jsonb, "after_state" jsonb NOT NULL, "undo_of_id" integer, "undo_until" TIMESTAMP WITH TIME ZONE, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "CHK_production_audit_undo" CHECK ((action = 'undo' AND undo_of_id IS NOT NULL) OR (action <> 'undo' AND undo_of_id IS NULL)), CONSTRAINT "CHK_production_audit_action" CHECK (action IN ('create','update','delete','undo')), CONSTRAINT "PK_14aa0f5115838e93dcf25a57fec" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_production_audit_company_record" ON "production_audit"  ("company_id", "record_id", "id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_production_audit_company_created" ON "production_audit"  ("company_id", "created_at", "id") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_production_audit_undo" ON "production_audit"  ("company_id", "undo_of_id") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_production_audit_company_id" ON "production_audit"  ("company_id", "id") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_users_company_id" ON "users"  ("company_id", "id") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_production_lines_company_id" ON "production_lines"  ("company_id", "id") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_workers_company_id" ON "workers"  ("company_id", "id") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_operations_company_id" ON "operations"  ("company_id", "id") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_time_slots_company_id" ON "time_slots"  ("company_id", "id") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_products_company_id" ON "products"  ("company_id", "id") `,
    );
    await queryRunner.query(
      `ALTER TABLE "production_records" ADD CONSTRAINT "FK_cfb17700a564d6779b82350c463" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "production_records" ADD CONSTRAINT "FK_5da81f739ee456293ec9de3d734" FOREIGN KEY ("production_line_id", "company_id") REFERENCES "production_lines"("id","company_id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "production_records" ADD CONSTRAINT "FK_d44538996d56c34b29b714f564b" FOREIGN KEY ("worker_id", "company_id") REFERENCES "workers"("id","company_id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "production_records" ADD CONSTRAINT "FK_29b082a0e59cbff43cd06a1c4a9" FOREIGN KEY ("operation_id", "company_id") REFERENCES "operations"("id","company_id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "production_records" ADD CONSTRAINT "FK_1389114127eca525b0e6624dd05" FOREIGN KEY ("time_slot_id", "company_id") REFERENCES "time_slots"("id","company_id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "production_records" ADD CONSTRAINT "FK_3eaa75a9d77fbb5404be15fad12" FOREIGN KEY ("product_id", "company_id") REFERENCES "products"("id","company_id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "production_records" ADD CONSTRAINT "FK_f597f0550ca3b1172ca7425bb62" FOREIGN KEY ("created_by_id", "company_id") REFERENCES "users"("id","company_id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "production_records" ADD CONSTRAINT "FK_484c9482b4177809c58791a3cda" FOREIGN KEY ("updated_by_id", "company_id") REFERENCES "users"("id","company_id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "production_records" ADD CONSTRAINT "FK_cfe28d2111a2cb53ab4a6e640f8" FOREIGN KEY ("deleted_by_id", "company_id") REFERENCES "users"("id","company_id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "production_audit" ADD CONSTRAINT "FK_388b437e1eb254ccf0b8afc5295" FOREIGN KEY ("record_id", "company_id") REFERENCES "production_records"("id","company_id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "production_audit" ADD CONSTRAINT "FK_f9ac3e65778699cd1eb98226939" FOREIGN KEY ("actor_id", "company_id") REFERENCES "users"("id","company_id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "production_audit" ADD CONSTRAINT "FK_c26f3f445d1454ee78d0e0c6adc" FOREIGN KEY ("undo_of_id", "company_id") REFERENCES "production_audit"("id","company_id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "production_audit" DROP CONSTRAINT "FK_c26f3f445d1454ee78d0e0c6adc"`,
    );
    await queryRunner.query(
      `ALTER TABLE "production_audit" DROP CONSTRAINT "FK_f9ac3e65778699cd1eb98226939"`,
    );
    await queryRunner.query(
      `ALTER TABLE "production_audit" DROP CONSTRAINT "FK_388b437e1eb254ccf0b8afc5295"`,
    );
    await queryRunner.query(
      `ALTER TABLE "production_records" DROP CONSTRAINT "FK_cfe28d2111a2cb53ab4a6e640f8"`,
    );
    await queryRunner.query(
      `ALTER TABLE "production_records" DROP CONSTRAINT "FK_484c9482b4177809c58791a3cda"`,
    );
    await queryRunner.query(
      `ALTER TABLE "production_records" DROP CONSTRAINT "FK_f597f0550ca3b1172ca7425bb62"`,
    );
    await queryRunner.query(
      `ALTER TABLE "production_records" DROP CONSTRAINT "FK_3eaa75a9d77fbb5404be15fad12"`,
    );
    await queryRunner.query(
      `ALTER TABLE "production_records" DROP CONSTRAINT "FK_1389114127eca525b0e6624dd05"`,
    );
    await queryRunner.query(
      `ALTER TABLE "production_records" DROP CONSTRAINT "FK_29b082a0e59cbff43cd06a1c4a9"`,
    );
    await queryRunner.query(
      `ALTER TABLE "production_records" DROP CONSTRAINT "FK_d44538996d56c34b29b714f564b"`,
    );
    await queryRunner.query(
      `ALTER TABLE "production_records" DROP CONSTRAINT "FK_5da81f739ee456293ec9de3d734"`,
    );
    await queryRunner.query(
      `ALTER TABLE "production_records" DROP CONSTRAINT "FK_cfb17700a564d6779b82350c463"`,
    );
    await queryRunner.query(`DROP INDEX "public"."UQ_products_company_id"`);
    await queryRunner.query(`DROP INDEX "public"."UQ_time_slots_company_id"`);
    await queryRunner.query(`DROP INDEX "public"."UQ_operations_company_id"`);
    await queryRunner.query(`DROP INDEX "public"."UQ_workers_company_id"`);
    await queryRunner.query(
      `DROP INDEX "public"."UQ_production_lines_company_id"`,
    );
    await queryRunner.query(`DROP INDEX "public"."UQ_users_company_id"`);
    await queryRunner.query(
      `DROP INDEX "public"."UQ_production_audit_company_id"`,
    );
    await queryRunner.query(`DROP INDEX "public"."UQ_production_audit_undo"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_production_audit_company_created"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_production_audit_company_record"`,
    );
    await queryRunner.query(`DROP TABLE "production_audit"`);
    await queryRunner.query(`DROP INDEX "public"."UQ_production_company_id"`);
    await queryRunner.query(`DROP INDEX "public"."UQ_production_request"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_production_company_date"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."UQ_production_active_combination"`,
    );
    await queryRunner.query(`DROP TABLE "production_records"`);
  }
}
