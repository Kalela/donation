import { MigrationInterface, QueryRunner } from "typeorm";

// npx typeorm migration:create /home/bagman/Projects/GWWC/donations/src/db/migrations/CreateTables
// Timestamp set below the roles-seeding migration (1796213998625) so tables are created first.
export class CreateTables1796213998000 implements MigrationInterface {

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`);

        await queryRunner.query(`
            CREATE TABLE "user" (
                "id" SERIAL NOT NULL,
                "internal_ref" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "firstName" character varying(100) NOT NULL,
                "lastName" character varying(100) NOT NULL,
                "email" character varying(100) NOT NULL,
                "password" character varying(255) NOT NULL,
                CONSTRAINT "PK_user" PRIMARY KEY ("id")
            )
        `);

        await queryRunner.query(`
            CREATE TABLE "role" (
                "id" SERIAL NOT NULL,
                "internal_ref" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "name" character varying(100) NOT NULL,
                "value" character varying(100) NOT NULL,
                CONSTRAINT "PK_role" PRIMARY KEY ("id")
            )
        `);

        await queryRunner.query(`
            CREATE TABLE "user_role" (
                "id" SERIAL NOT NULL,
                "user_internal_ref" uuid NOT NULL,
                "role_internal_ref" uuid NOT NULL,
                "status" character varying(20) NOT NULL,
                CONSTRAINT "PK_user_role" PRIMARY KEY ("id")
            )
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TABLE "user_role"`);
        await queryRunner.query(`DROP TABLE "role"`);
        await queryRunner.query(`DROP TABLE "user"`);
    }

}
