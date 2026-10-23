import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddProductFinalOperation1792782440464 implements MigrationInterface {
  name = 'AddProductFinalOperation1792782440464';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "products" ADD "final_operation_id" integer`,
    );
    await queryRunner.query(
      `ALTER TABLE "products" ADD CONSTRAINT "FK_b394081af2cb76e8c945fd20bf1" FOREIGN KEY ("final_operation_id", "company_id") REFERENCES "operations"("id","company_id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "products" DROP CONSTRAINT "FK_b394081af2cb76e8c945fd20bf1"`,
    );
    await queryRunner.query(
      `ALTER TABLE "products" DROP COLUMN "final_operation_id"`,
    );
  }
}
