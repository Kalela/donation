import { MigrationInterface, QueryRunner } from "typeorm";

// History tables created by typeorm-auditing. Columns mirror each origin entity
// (all nullable; primary/generated stripped) plus the library's own columns:
//   _seq        bigint identity, primary key
//   _action     'Create' | 'Update' | 'Delete'
//   _modifiedAt timestamp the history row was written
// Column set verified offline against the audit entities' TypeORM metadata.
// An index mirrors each origin's primary key column (id).
export class CreateAuditTables1796299010000 implements MigrationInterface {

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            CREATE TABLE "user_audit" (
                "_seq" BIGSERIAL NOT NULL,
                "_action" character varying(20) NOT NULL,
                "_modifiedAt" TIMESTAMP NOT NULL DEFAULT now(),
                "id" integer,
                "internal_ref" uuid,
                "firstName" character varying(100),
                "lastName" character varying(100),
                "email" character varying(100),
                "password" character varying(255),
                "created_at" TIMESTAMP,
                "updated_at" TIMESTAMP,
                "created_by" uuid,
                "modified_by" uuid,
                CONSTRAINT "PK_user_audit" PRIMARY KEY ("_seq")
            )
        `);
        await queryRunner.query(`CREATE INDEX "IDX_user_audit_id" ON "user_audit" ("id")`);

        await queryRunner.query(`
            CREATE TABLE "account_audit" (
                "_seq" BIGSERIAL NOT NULL,
                "_action" character varying(20) NOT NULL,
                "_modifiedAt" TIMESTAMP NOT NULL DEFAULT now(),
                "id" integer,
                "internal_ref" uuid,
                "user_internal_ref" uuid,
                "charity_internal_ref" uuid,
                "account_number" character varying(100),
                "account_holder_name" character varying(100),
                "account_alias" character varying(100),
                "currency" character varying(3),
                "status" character varying(20) DEFAULT 'created',
                "created_at" TIMESTAMP,
                "updated_at" TIMESTAMP,
                "created_by" uuid,
                "modified_by" uuid,
                CONSTRAINT "PK_account_audit" PRIMARY KEY ("_seq")
            )
        `);
        await queryRunner.query(`CREATE INDEX "IDX_account_audit_id" ON "account_audit" ("id")`);

        await queryRunner.query(`
            CREATE TABLE "charity_audit" (
                "_seq" BIGSERIAL NOT NULL,
                "_action" character varying(20) NOT NULL,
                "_modifiedAt" TIMESTAMP NOT NULL DEFAULT now(),
                "id" integer,
                "internal_ref" uuid,
                "name" character varying(100),
                "type" character varying(50),
                "created_at" TIMESTAMP,
                "updated_at" TIMESTAMP,
                "created_by" uuid,
                "modified_by" uuid,
                CONSTRAINT "PK_charity_audit" PRIMARY KEY ("_seq")
            )
        `);
        await queryRunner.query(`CREATE INDEX "IDX_charity_audit_id" ON "charity_audit" ("id")`);

        await queryRunner.query(`
            CREATE TABLE "donation_audit" (
                "_seq" BIGSERIAL NOT NULL,
                "_action" character varying(20) NOT NULL,
                "_modifiedAt" TIMESTAMP NOT NULL DEFAULT now(),
                "id" integer,
                "internal_ref" uuid,
                "amount" character varying,
                "currency" character varying(3),
                "status" character varying(20) DEFAULT 'created',
                "created_at" TIMESTAMP,
                "updated_at" TIMESTAMP,
                "created_by" uuid,
                "modified_by" uuid,
                CONSTRAINT "PK_donation_audit" PRIMARY KEY ("_seq")
            )
        `);
        await queryRunner.query(`CREATE INDEX "IDX_donation_audit_id" ON "donation_audit" ("id")`);

        await queryRunner.query(`
            CREATE TABLE "payment_audit" (
                "_seq" BIGSERIAL NOT NULL,
                "_action" character varying(20) NOT NULL,
                "_modifiedAt" TIMESTAMP NOT NULL DEFAULT now(),
                "id" integer,
                "internal_ref" uuid,
                "external_ref" character varying,
                "donation_internal_ref" uuid,
                "ordering_party_account_internal_ref" uuid,
                "counter_party_account_internal_ref" uuid,
                "amount" character varying,
                "currency" character varying(3),
                "created_at" TIMESTAMP,
                "updated_at" TIMESTAMP,
                "created_by" uuid,
                "modified_by" uuid,
                CONSTRAINT "PK_payment_audit" PRIMARY KEY ("_seq")
            )
        `);
        await queryRunner.query(`CREATE INDEX "IDX_payment_audit_id" ON "payment_audit" ("id")`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TABLE "payment_audit"`);
        await queryRunner.query(`DROP TABLE "donation_audit"`);
        await queryRunner.query(`DROP TABLE "charity_audit"`);
        await queryRunner.query(`DROP TABLE "account_audit"`);
        await queryRunner.query(`DROP TABLE "user_audit"`);
    }

}
