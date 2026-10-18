import { MigrationInterface, QueryRunner } from "typeorm";

export class LinkUsersToCompanies1792358179233 implements MigrationInterface {
    name = 'LinkUsersToCompanies1792358179233'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE INDEX "IDX_users_company_id" ON "users"  ("company_id") `);
        await queryRunner.query(`ALTER TABLE "users" ADD CONSTRAINT "FK_7ae6334059289559722437bcc1c" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "users" DROP CONSTRAINT "FK_7ae6334059289559722437bcc1c"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_users_company_id"`);
    }

}
