import { MigrationInterface, QueryRunner } from "typeorm";

export class CreatePasswordResets1792494756752 implements MigrationInterface {
    name = 'CreatePasswordResets1792494756752'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "password_resets" ("id" SERIAL NOT NULL, "user_id" integer NOT NULL, "token_hash" character varying(64) NOT NULL, "expires_at" TIMESTAMP WITH TIME ZONE NOT NULL, "used_at" TIMESTAMP WITH TIME ZONE, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_323290a9239ad3d397ad78018ec" UNIQUE ("token_hash"), CONSTRAINT "PK_4816377aa98211c1de34469e742" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_password_resets_user_id" ON "password_resets"  ("user_id") `);
        await queryRunner.query(`CREATE INDEX "IDX_password_resets_expires_at" ON "password_resets"  ("expires_at") `);
        await queryRunner.query(`ALTER TABLE "password_resets" ADD CONSTRAINT "FK_f7a4c3bc48f24df007936d217be" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "password_resets" DROP CONSTRAINT "FK_f7a4c3bc48f24df007936d217be"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_password_resets_expires_at"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_password_resets_user_id"`);
        await queryRunner.query(`DROP TABLE "password_resets"`);
    }

}
