import { MigrationInterface, QueryRunner } from "typeorm";

// npx typeorm migration:create /home/bagman/Projects/GWWC/donations/src/db/migrations/CharityGiveDirectlySeeding
export class CharityGiveDirectlySeeding1796298821573 implements MigrationInterface {

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(
            `INSERT INTO charity (internal_ref, name, type) values ('27ad799e-c971-44f5-8b4c-bd6210e4d992', 'GiveDirectly', 'trust');`
        )
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(
            `DELETE FROM charity WHERE internal_ref = '27ad799e-c971-44f5-8b4c-bd6210e4d992';`
        )
    }

}
