import { MigrationInterface, QueryRunner } from "typeorm";

// npx typeorm migration:create /home/bagman/Projects/GWWC/donations/src/db/migrations/CreatePaymentTable
// Timestamped after the donation table (1796298980000) so both land with the donation feature.
export class CreatePaymentTable1796298990000 implements MigrationInterface {

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            CREATE TABLE "payment" (
                "id" SERIAL NOT NULL,
                "internal_ref" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "external_ref" character varying,
                "donation_internal_ref" uuid NOT NULL,
                "ordering_party_account_internal_ref" uuid NOT NULL,
                "counter_party_account_internal_ref" uuid NOT NULL,
                "amount" character varying NOT NULL,
                "currency" character varying(3) NOT NULL,
                CONSTRAINT "PK_payment" PRIMARY KEY ("id")
            )
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TABLE "payment"`);
    }

}
