import { MigrationInterface, QueryRunner } from "typeorm";

// npx typeorm migration:create /home/bagman/Projects/GWWC/donations/src/db/migrations/CreateCharityTable
// Timestamp set below the GiveDirectly charity seeding (1796298821573) so the table exists first.
export class CreateCharityTable1796298800000 implements MigrationInterface {

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            CREATE TABLE "charity" (
                "id" SERIAL NOT NULL,
                "internal_ref" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "name" character varying(100) NOT NULL,
                "type" character varying(50) NOT NULL,
                CONSTRAINT "PK_charity" PRIMARY KEY ("id")
            )
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TABLE "charity"`);
    }

}
