/**
 * Audit-system verification against a real Postgres.
 *
 * Runs the real migrations (via the app DataSource under tsx, which can load
 * the .ts migration files) and exercises create / update / delete so the
 * typeorm-auditing subscriber writes history rows — proving the hand-authored
 * history-table DDL matches what the subscriber inserts. Also checks the added
 * columns, stamping, updated_at bump, and migration reversibility.
 *
 * Usage:
 *   podman compose up -d db        # or: docker compose up -d db
 *   npx tsx scripts/verify-audit.ts
 *
 * Exits 0 on success, 1 on any failed check. Mutates the configured database
 * (POSTGRES_URI) — point it at a disposable dev/test database.
 */
import "reflect-metadata";
import "dotenv/config";
import dataSource from "../src/db/datasource";
import { Charity } from "../src/domain/charity/data/charity";
import { CharityAudit } from "../src/domain/charity/data/audit/charity-audit";
import { AuditingAction } from "typeorm-auditing";

let failures = 0;
function check(label: string, ok: boolean, detail = ""): void {
    if (ok) {
        console.log(`  ✓ ${label}`);
    } else {
        failures += 1;
        console.error(`  ✗ ${label}${detail ? ` — ${detail}` : ""}`);
    }
}

async function main(): Promise<void> {
    await dataSource.initialize(); // migrationsRun: true applies all migrations
    console.log("DataSource initialized, migrations applied.\n");

    console.log("Schema:");
    const accountCols: Array<{ column_name: string }> = await dataSource.query(
        `SELECT column_name FROM information_schema.columns WHERE table_name = 'account'`
    );
    const colNames = accountCols.map((c) => c.column_name);
    for (const col of ["created_at", "updated_at", "created_by", "modified_by"]) {
        check(`account.${col} exists`, colNames.includes(col));
    }
    const auditTables: Array<{ table_name: string }> = await dataSource.query(
        `SELECT table_name FROM information_schema.tables WHERE table_name LIKE '%\\_audit'`
    );
    const auditNames = auditTables.map((t) => t.table_name);
    for (const t of ["user_audit", "account_audit", "charity_audit", "donation_audit", "payment_audit"]) {
        check(`table ${t} exists`, auditNames.includes(t));
    }

    console.log("\nCreate / Update / Delete history (DDL matches subscriber inserts):");
    const charity = await Charity.create({ name: "Audit Test Co", type: "charity" }).save();
    const ref = charity.internal_ref;
    charity.name = "Audit Test Co (renamed)";
    await charity.save();
    await charity.remove();

    const history = await dataSource
        .getRepository(CharityAudit)
        .find({ where: { internal_ref: ref }, order: { _seq: "ASC" } });
    check(
        "three history rows: Create, Update, Delete",
        JSON.stringify(history.map((h) => h._action)) ===
            JSON.stringify([AuditingAction.Create, AuditingAction.Update, AuditingAction.Delete]),
        `got ${JSON.stringify(history.map((h) => h._action))}`
    );
    check("Create row keeps original name", history[0]?.name === "Audit Test Co");
    check("Update row keeps new name", history[1]?.name === "Audit Test Co (renamed)");
    await dataSource.getRepository(CharityAudit).delete({ internal_ref: ref });

    console.log("\nStamping + updated_at bump:");
    const actor = "00000000-0000-0000-0000-000000000001";
    const stamped = Charity.create({ name: "Stamp Co", type: "charity" });
    stamped.created_by = actor;
    stamped.modified_by = actor;
    const saved = await stamped.save();
    const firstUpdatedAt = saved.updated_at.getTime();
    saved.name = "Stamp Co v2";
    saved.modified_by = actor;
    const updated = await saved.save();
    check("created_by persisted", updated.created_by === actor);
    check("modified_by persisted", updated.modified_by === actor);
    check(
        "updated_at did not go backwards",
        updated.updated_at.getTime() >= firstUpdatedAt,
        `first=${firstUpdatedAt} second=${updated.updated_at.getTime()}`
    );
    const stampRef = updated.internal_ref;
    await updated.remove();
    await dataSource.getRepository(CharityAudit).delete({ internal_ref: stampRef });

    console.log("\nMigration reversibility (down then up):");
    await dataSource.undoLastMigration(); // CreateAuditTables
    await dataSource.undoLastMigration(); // AddAuditColumns
    let present: Array<{ table_name: string }> = await dataSource.query(
        `SELECT table_name FROM information_schema.tables WHERE table_name = 'charity_audit'`
    );
    check("charity_audit dropped by down()", present.length === 0);
    await dataSource.runMigrations();
    present = await dataSource.query(
        `SELECT table_name FROM information_schema.tables WHERE table_name = 'charity_audit'`
    );
    check("charity_audit recreated by up()", present.length === 1);

    await dataSource.destroy();
    console.log(`\n${failures === 0 ? "ALL CHECKS PASSED" : `${failures} CHECK(S) FAILED`}`);
    process.exit(failures === 0 ? 0 : 1);
}

main().catch((err) => {
    console.error("verify-audit failed:", err);
    process.exit(1);
});
