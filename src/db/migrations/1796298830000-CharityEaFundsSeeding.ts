import { MigrationInterface, QueryRunner } from "typeorm";

// npx typeorm migration:create /home/bagman/Projects/GWWC/donations/src/db/migrations/CharityEaFundsSeeding
export class CharityEaFundsSeeding1796298830000 implements MigrationInterface {

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(
            `INSERT INTO charity (internal_ref, name, type) values ('2aa9a854-149c-46fa-91fe-a58df67ad0c4', 'EA Funds', 'fund');`
        )
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(
            `DELETE FROM charity WHERE internal_ref = '2aa9a854-149c-46fa-91fe-a58df67ad0c4';`
        )
    }

}
