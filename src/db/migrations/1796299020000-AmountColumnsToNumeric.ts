import { MigrationInterface, QueryRunner } from "typeorm";

// npx typeorm migration:create /home/bagman/Projects/GWWC/donations/src/db/migrations/AmountColumnsToNumeric
// Converts donation.amount and payment.amount from varchar to numeric(23,8) so the
// database enforces numeric range/scale and sorts/aggregates correctly. The entity
// fields stay `string` because the pg driver returns numeric as string.
export class AmountColumnsToNumeric1796299020000 implements MigrationInterface {

    private readonly tables = ["donation", "payment"];

    public async up(queryRunner: QueryRunner): Promise<void> {
        for (const table of this.tables) {
            await queryRunner.query(`
                ALTER TABLE "${table}"
                    ALTER COLUMN "amount" TYPE numeric(23,8) USING "amount"::numeric
            `);
        }
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        for (const table of this.tables) {
            await queryRunner.query(`
                ALTER TABLE "${table}"
                    ALTER COLUMN "amount" TYPE character varying USING "amount"::character varying
            `);
        }
    }

}
