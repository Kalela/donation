import { MigrationInterface, QueryRunner } from "typeorm";

// Adds the AuditableEntity columns to every audited table:
//   created_at / updated_at  -> managed by TypeORM (CreateDateColumn/UpdateDateColumn)
//   created_by / modified_by -> stamped manually by services (nullable uuid)
export class AddAuditColumns1796299000000 implements MigrationInterface {

    private readonly tables = ["user", "account", "charity", "donation", "payment"];

    public async up(queryRunner: QueryRunner): Promise<void> {
        for (const table of this.tables) {
            await queryRunner.query(`
                ALTER TABLE "${table}"
                    ADD "created_at" TIMESTAMP NOT NULL DEFAULT now(),
                    ADD "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
                    ADD "created_by" uuid,
                    ADD "modified_by" uuid
            `);
        }
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        for (const table of this.tables) {
            await queryRunner.query(`
                ALTER TABLE "${table}"
                    DROP COLUMN "modified_by",
                    DROP COLUMN "created_by",
                    DROP COLUMN "updated_at",
                    DROP COLUMN "created_at"
            `);
        }
    }

}
