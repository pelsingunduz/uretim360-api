import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateProductionDefinitions1792498032710 implements MigrationInterface {
    name = 'CreateProductionDefinitions1792498032710'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "products" ("id" SERIAL NOT NULL, "company_id" integer NOT NULL, "name" character varying(150) NOT NULL, "code" character varying(60), "color_code" character varying(60), "is_active" boolean NOT NULL DEFAULT true, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "CHK_products_code" CHECK (code IS NULL OR length(btrim(code)) > 0), CONSTRAINT "CHK_products_name" CHECK (length(btrim(name)) > 0), CONSTRAINT "PK_0806c755e0aca124e67c0cf6d7d" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_products_company_active" ON "products"  ("company_id", "is_active") `);
        await queryRunner.query(`CREATE UNIQUE INDEX "UQ_products_company_code" ON "products"  ("company_id", "code") `);
        await queryRunner.query(`CREATE TABLE "time_slots" ("id" SERIAL NOT NULL, "company_id" integer NOT NULL, "name" character varying(150) NOT NULL, "start_time" TIME(0) NOT NULL, "end_time" TIME(0) NOT NULL, "is_active" boolean NOT NULL DEFAULT true, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "CHK_time_slots_different_times" CHECK (start_time <> end_time), CONSTRAINT "CHK_time_slots_name" CHECK (length(btrim(name)) > 0), CONSTRAINT "PK_f87c73d8648c3f3f297adba3cb8" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_time_slots_company_active" ON "time_slots"  ("company_id", "is_active") `);
        await queryRunner.query(`CREATE UNIQUE INDEX "UQ_time_slots_company_times" ON "time_slots"  ("company_id", "start_time", "end_time") `);
        await queryRunner.query(`CREATE UNIQUE INDEX "UQ_time_slots_company_name" ON "time_slots"  ("company_id", "name") `);
        await queryRunner.query(`CREATE TABLE "operations" ("id" SERIAL NOT NULL, "company_id" integer NOT NULL, "name" character varying(150) NOT NULL, "category" character varying(100) NOT NULL DEFAULT '', "is_active" boolean NOT NULL DEFAULT true, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "CHK_operations_name" CHECK (length(btrim(name)) > 0), CONSTRAINT "PK_7b62d84d6f9912b975987165856" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_operations_company_active" ON "operations"  ("company_id", "is_active") `);
        await queryRunner.query(`CREATE UNIQUE INDEX "UQ_operations_company_name" ON "operations"  ("company_id", "name") `);
        await queryRunner.query(`CREATE TABLE "workers" ("id" SERIAL NOT NULL, "company_id" integer NOT NULL, "name" character varying(150) NOT NULL, "is_active" boolean NOT NULL DEFAULT true, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "CHK_workers_name" CHECK (length(btrim(name)) > 0), CONSTRAINT "PK_e950c9aba3bd84a4f193058d838" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_workers_company_active" ON "workers"  ("company_id", "is_active") `);
        await queryRunner.query(`CREATE TABLE "production_lines" ("id" SERIAL NOT NULL, "company_id" integer NOT NULL, "name" character varying(150) NOT NULL, "color" character varying(7) NOT NULL DEFAULT '#3A5A9C', "is_active" boolean NOT NULL DEFAULT true, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "CHK_production_lines_name" CHECK (length(btrim(name)) > 0), CONSTRAINT "PK_da8fe32997fb6cedd9c25a83f4c" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_production_lines_company_active" ON "production_lines"  ("company_id", "is_active") `);
        await queryRunner.query(`CREATE UNIQUE INDEX "UQ_production_lines_company_name" ON "production_lines"  ("company_id", "name") `);
        await queryRunner.query(`ALTER TABLE "products" ADD CONSTRAINT "FK_b417f1726f6ccafb18730adffb0" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "time_slots" ADD CONSTRAINT "FK_0a1fcc8a2173d421ca569a35c9a" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "operations" ADD CONSTRAINT "FK_d559cb8f3aa7dc1b9c63d27ae5b" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "workers" ADD CONSTRAINT "FK_424983589f1bd50a00e5674d768" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "production_lines" ADD CONSTRAINT "FK_64c27e190dcda1692e7f89e98fd" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "production_lines" DROP CONSTRAINT "FK_64c27e190dcda1692e7f89e98fd"`);
        await queryRunner.query(`ALTER TABLE "workers" DROP CONSTRAINT "FK_424983589f1bd50a00e5674d768"`);
        await queryRunner.query(`ALTER TABLE "operations" DROP CONSTRAINT "FK_d559cb8f3aa7dc1b9c63d27ae5b"`);
        await queryRunner.query(`ALTER TABLE "time_slots" DROP CONSTRAINT "FK_0a1fcc8a2173d421ca569a35c9a"`);
        await queryRunner.query(`ALTER TABLE "products" DROP CONSTRAINT "FK_b417f1726f6ccafb18730adffb0"`);
        await queryRunner.query(`DROP INDEX "public"."UQ_production_lines_company_name"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_production_lines_company_active"`);
        await queryRunner.query(`DROP TABLE "production_lines"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_workers_company_active"`);
        await queryRunner.query(`DROP TABLE "workers"`);
        await queryRunner.query(`DROP INDEX "public"."UQ_operations_company_name"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_operations_company_active"`);
        await queryRunner.query(`DROP TABLE "operations"`);
        await queryRunner.query(`DROP INDEX "public"."UQ_time_slots_company_name"`);
        await queryRunner.query(`DROP INDEX "public"."UQ_time_slots_company_times"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_time_slots_company_active"`);
        await queryRunner.query(`DROP TABLE "time_slots"`);
        await queryRunner.query(`DROP INDEX "public"."UQ_products_company_code"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_products_company_active"`);
        await queryRunner.query(`DROP TABLE "products"`);
    }

}
