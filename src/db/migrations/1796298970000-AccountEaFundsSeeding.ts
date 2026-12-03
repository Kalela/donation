import { MigrationInterface, QueryRunner } from "typeorm";

// npx typeorm migration:create /home/bagman/Projects/GWWC/donations/src/db/migrations/AccountEaFundsSeeding
export class AccountEaFundsSeeding1796298970000 implements MigrationInterface {

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(
            `INSERT INTO account (internal_ref, user_internal_ref, charity_internal_ref, account_number, account_holder_name, account_alias, currency, status) values ('8b9e98eb-23fc-4384-9cef-e5f25b775ed0', NULL, '2aa9a854-149c-46fa-91fe-a58df67ad0c4', '0000000002', 'EA Funds', 'EA Funds', 'USD', 'active');`
        )
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(
            `DELETE FROM account WHERE internal_ref = '8b9e98eb-23fc-4384-9cef-e5f25b775ed0';`
        )
    }

}
