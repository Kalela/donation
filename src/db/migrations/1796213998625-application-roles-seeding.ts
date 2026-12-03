import { MigrationInterface, QueryRunner } from "typeorm";

// npx typeorm migration:create /home/bagman/Projects/GWWC/donations/src/db/migrations
export class ApplicationRolesSeeding1796213998625 implements MigrationInterface {

    public async up(queryRunner: QueryRunner): Promise<void> {
                await queryRunner.query(
            `INSERT INTO role (internal_ref, name, value) values ('1ad21d17-7402-4039-a819-168124135be3', 'Donor', 'donor'),('34f15565-0f95-448a-b282-d90eb364bf0e', 'Admin', 'admin'),('93bd72c7-89ce-48d3-a474-37fddb5cdb57', 'Charity', 'charity');`
        )
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`truncate table role`)
    }

}
