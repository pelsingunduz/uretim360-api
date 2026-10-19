import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateLoginLimits1792400179101 implements MigrationInterface {
    name = 'CreateLoginLimits1792400179101'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "login_limits" ("key" character varying(64) NOT NULL, "attempts" integer NOT NULL, "resets_at" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "PK_8779a807901c4bcbb4bdf38d42a" PRIMARY KEY ("key"))`);
        await queryRunner.query(`CREATE INDEX "IDX_login_limits_resets_at" ON "login_limits"  ("resets_at") `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX "public"."IDX_login_limits_resets_at"`);
        await queryRunner.query(`DROP TABLE "login_limits"`);
    }

}
