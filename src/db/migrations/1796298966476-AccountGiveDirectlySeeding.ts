import { MigrationInterface, QueryRunner } from "typeorm";

// npx typeorm migration:create /home/bagman/Projects/GWWC/donations/src/db/migrations/AccountGiveDirectlySeeding
export class AccountGiveDirectlySeeding1796298966476 implements MigrationInterface {

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(
            `INSERT INTO account (internal_ref, user_internal_ref, charity_internal_ref, account_number, account_holder_name, account_alias, currency, status) values ('a80a8893-d9bb-4c8f-9b5f-873747a5fd07', NULL, '27ad799e-c971-44f5-8b4c-bd6210e4d992', '0000000001', 'GiveDirectly', 'GiveDirectly', 'USD', 'active');`
        )
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(
            `DELETE FROM account WHERE internal_ref = 'a80a8893-d9bb-4c8f-9b5f-873747a5fd07';`
        )
    }

}
