import { MigrationInterface, QueryRunner } from "typeorm";

// npx typeorm migration:create /home/bagman/Projects/GWWC/donations/src/db/migrations/CreateDonationTable
// Timestamped after the account seeding (1796298970000) so it is created alongside the donation feature.
export class CreateDonationTable1796298980000 implements MigrationInterface {

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            CREATE TABLE "donation" (
                "id" SERIAL NOT NULL,
                "internal_ref" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "amount" character varying NOT NULL,
                "currency" character varying(3) NOT NULL,
                "status" character varying(20) NOT NULL DEFAULT 'created',
                CONSTRAINT "PK_donation" PRIMARY KEY ("id")
            )
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TABLE "donation"`);
    }

}
