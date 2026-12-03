import { MigrationInterface, QueryRunner } from "typeorm";

// npx typeorm migration:create /home/bagman/Projects/GWWC/donations/src/db/migrations/CreateAccountTable
// Timestamp set below the GiveDirectly account seeding (1796298966476) so the table exists first.
export class CreateAccountTable1796298900000 implements MigrationInterface {

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            CREATE TABLE "account" (
                "id" SERIAL NOT NULL,
                "internal_ref" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "user_internal_ref" uuid,
                "charity_internal_ref" uuid,
                "account_number" character varying(100) NOT NULL,
                "account_holder_name" character varying(100) NOT NULL,
                "account_alias" character varying(100) NOT NULL,
                "currency" character varying(3) NOT NULL,
                "status" character varying(20) NOT NULL DEFAULT 'created',
                CONSTRAINT "PK_account" PRIMARY KEY ("id")
            )
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TABLE "account"`);
    }

}
