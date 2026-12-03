import { describe, it, expect, beforeAll, afterAll } from "vitest";
import dataSource from "../../src/db/datasource";
import { Charity } from "../../src/domain/charity/data/charity";
import { CharityAudit } from "../../src/domain/charity/data/audit/charity-audit";
import { AuditingAction } from "typeorm-auditing";

// This suite talks to a real Postgres. It is skipped unless RUN_DB_TESTS=1 so
// that CI (which has no database) stays green. Run it locally with:
//   docker compose up -d db && RUN_DB_TESTS=1 npm test
const runDb = process.env.RUN_DB_TESTS === "1";
const d = runDb ? describe : describe.skip;

d("entity auditing (postgres)", () => {
    beforeAll(async () => {
        // migrationsRun: true applies the audit migrations on initialize().
        await dataSource.initialize();
    });

    afterAll(async () => {
        if (dataSource.isInitialized) await dataSource.destroy();
    });

    it("adds the audit columns and creates the audit tables", async () => {
        const columns: Array<{ column_name: string }> = await dataSource.query(
            `SELECT column_name FROM information_schema.columns WHERE table_name = 'account'`
        );
        const names = columns.map((c) => c.column_name);
        expect(names).toEqual(
            expect.arrayContaining(["created_at", "updated_at", "created_by", "modified_by"])
        );

        const tables: Array<{ table_name: string }> = await dataSource.query(
            `SELECT table_name FROM information_schema.tables WHERE table_name LIKE '%_audit'`
        );
        const auditTables = tables.map((t) => t.table_name);
        expect(auditTables).toEqual(
            expect.arrayContaining([
                "user_audit",
                "account_audit",
                "charity_audit",
                "donation_audit",
                "payment_audit",
            ])
        );
    });

    it("writes Create/Update/Delete history rows (DDL matches subscriber inserts)", async () => {
        const charity = await Charity.create({ name: "Audit Test Co", type: "charity" }).save();
        const ref = charity.internal_ref;

        charity.name = "Audit Test Co (renamed)";
        await charity.save();

        await charity.remove();

        const history = await dataSource.getRepository(CharityAudit).find({
            where: { internal_ref: ref },
            order: { _seq: "ASC" },
        });

        expect(history.map((h) => h._action)).toEqual([
            AuditingAction.Create,
            AuditingAction.Update,
            AuditingAction.Delete,
        ]);
        expect(history[0].name).toBe("Audit Test Co");
        expect(history[1].name).toBe("Audit Test Co (renamed)");

        // cleanup the history rows this test produced
        await dataSource.getRepository(CharityAudit).delete({ internal_ref: ref });
    });

    it("stamps created_by/modified_by and bumps updated_at on update", async () => {
        const actor = "00000000-0000-0000-0000-000000000001";
        const charity = Charity.create({ name: "Stamp Co", type: "charity" });
        charity.created_by = actor;
        charity.modified_by = actor;
        const saved = await charity.save();
        const firstUpdatedAt = saved.updated_at.getTime();

        saved.name = "Stamp Co v2";
        saved.modified_by = actor;
        const updated = await saved.save();

        expect(updated.created_by).toBe(actor);
        expect(updated.modified_by).toBe(actor);
        expect(updated.updated_at.getTime()).toBeGreaterThanOrEqual(firstUpdatedAt);

        const ref = updated.internal_ref;
        await updated.remove();
        await dataSource.getRepository(CharityAudit).delete({ internal_ref: ref });
    });

    it("down() then up() leaves the audit schema clean", async () => {
        // Undo CreateAuditTables, then AddAuditColumns.
        await dataSource.undoLastMigration();
        await dataSource.undoLastMigration();

        let tables: Array<{ table_name: string }> = await dataSource.query(
            `SELECT table_name FROM information_schema.tables WHERE table_name = 'charity_audit'`
        );
        expect(tables).toHaveLength(0);

        await dataSource.runMigrations();

        tables = await dataSource.query(
            `SELECT table_name FROM information_schema.tables WHERE table_name = 'charity_audit'`
        );
        expect(tables).toHaveLength(1);
    });
});
