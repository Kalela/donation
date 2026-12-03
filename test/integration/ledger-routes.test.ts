import { describe, it, expect, vi, beforeEach } from "vitest";
import express from "express";
import request from "supertest";

// Mock the TypeORM entities so the route layer can be exercised without a DB.
vi.mock("../../src/domain/auth/data/user", () => ({
    User: { findOneBy: vi.fn() },
}));
vi.mock("../../src/domain/auth/data/role", () => ({
    Role: { findOneBy: vi.fn() },
}));
vi.mock("../../src/domain/auth/data/user_role", () => ({
    UserRole: { findOneBy: vi.fn() },
}));
vi.mock("../../src/domain/ledger/data/account", () => ({
    Account: { findOneBy: vi.fn(), create: vi.fn() },
}));

import ledgerRouter from "../../src/routes/ledger/ledger";
import { User } from "../../src/domain/auth/data/user";
import { Role } from "../../src/domain/auth/data/role";
import { UserRole } from "../../src/domain/auth/data/user_role";
import { Account } from "../../src/domain/ledger/data/account";

const mockedUser = User as unknown as { findOneBy: ReturnType<typeof vi.fn> };
const mockedRole = Role as unknown as { findOneBy: ReturnType<typeof vi.fn> };
const mockedUserRole = UserRole as unknown as { findOneBy: ReturnType<typeof vi.fn> };
const mockedAccount = Account as unknown as {
    findOneBy: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
};

function buildApp() {
    const app = express();
    app.use(express.urlencoded({ extended: true }));
    app.use(express.json());
    app.use("/api/ledger", ledgerRouter);
    return app;
}

const app = buildApp();

const validAccount = {
    user_internal_ref: "donor-1",
    account_number: "0000000002",
    account_holder_name: "Ada Lovelace",
    account_alias: "Ada's giving account",
    currency: "USD",
};

beforeEach(() => {
    vi.clearAllMocks();
    // Sensible happy-path defaults; individual tests override as needed.
    mockedUser.findOneBy.mockResolvedValue({ internal_ref: "donor-1" });
    mockedRole.findOneBy.mockResolvedValue({ internal_ref: "role-donor" });
    mockedUserRole.findOneBy.mockResolvedValue({ status: "active" });
    mockedAccount.findOneBy.mockResolvedValue(null);
    mockedAccount.create.mockImplementation((data: any) => {
        const account: any = { ...data, internal_ref: "account-1" };
        account.save = vi.fn().mockResolvedValue(account);
        return account;
    });
});

describe("POST /api/ledger/accounts", () => {
    it("creates an account for an existing donor and returns 201", async () => {
        const res = await request(app).post("/api/ledger/accounts").send(validAccount);

        expect(res.status).toBe(201);
        expect(res.body.message).toBe("Account created successfully!");
        expect(res.body.account).toMatchObject({
            internal_ref: "account-1",
            user_internal_ref: "donor-1",
            account_number: "0000000002",
            account_holder_name: "Ada Lovelace",
            account_alias: "Ada's giving account",
            currency: "USD",
            status: "created",
        });

        // New accounts start in the "created" status.
        expect(mockedAccount.create.mock.calls[0][0].status).toBe("created");

        // The donor role is resolved and checked using the user's ref.
        expect(mockedUserRole.findOneBy).toHaveBeenCalledWith({
            user_internal_ref: "donor-1",
            role_internal_ref: "role-donor",
            status: "active",
        });

        // The account is persisted against the donor, not a charity.
        const createArg = mockedAccount.create.mock.calls[0][0];
        expect(createArg.user_internal_ref).toBe("donor-1");
        expect(createArg.charity_internal_ref).toBeNull();
    });

    it("returns 422 and lists the missing required fields", async () => {
        const res = await request(app)
            .post("/api/ledger/accounts")
            .send({ currency: "USD" });

        expect(res.status).toBe(422);
        expect(res.body.message).toContain("user_internal_ref");
        expect(res.body.message).toContain("account_number");
        expect(res.body.message).toContain("account_holder_name");
        expect(res.body.message).toContain("account_alias");
        expect(mockedUser.findOneBy).not.toHaveBeenCalled();
    });

    it("returns 422 for an invalid currency code", async () => {
        const res = await request(app)
            .post("/api/ledger/accounts")
            .send({ ...validAccount, currency: "dollars" });

        expect(res.status).toBe(422);
        expect(res.body.message).toBe("currency must be a valid 3-letter ISO currency code");
        expect(mockedUser.findOneBy).not.toHaveBeenCalled();
    });

    it("returns 404 when the donor does not exist", async () => {
        mockedUser.findOneBy.mockResolvedValue(null);

        const res = await request(app).post("/api/ledger/accounts").send(validAccount);

        expect(res.status).toBe(404);
        expect(res.body.message).toBe("Donor does not exist");
        expect(mockedAccount.create).not.toHaveBeenCalled();
    });

    it("returns 403 when the user is not a donor", async () => {
        mockedUserRole.findOneBy.mockResolvedValue(null);

        const res = await request(app).post("/api/ledger/accounts").send(validAccount);

        expect(res.status).toBe(403);
        expect(res.body.message).toBe("User is not a donor");
        expect(mockedAccount.create).not.toHaveBeenCalled();
    });

    it("returns 500 when the donor role has not been seeded", async () => {
        mockedRole.findOneBy.mockResolvedValue(null);

        const res = await request(app).post("/api/ledger/accounts").send(validAccount);

        expect(res.status).toBe(500);
        expect(res.body.message).toBe("Donor role not seeded");
        expect(mockedAccount.create).not.toHaveBeenCalled();
    });

    it("returns 400 when an account with the same number already exists", async () => {
        mockedAccount.findOneBy.mockResolvedValue({ id: 1, account_number: validAccount.account_number });

        const res = await request(app).post("/api/ledger/accounts").send(validAccount);

        expect(res.status).toBe(400);
        expect(res.body.message).toBe("Account already exists");
        expect(mockedAccount.create).not.toHaveBeenCalled();
    });
});

function makeStoredAccount(overrides: Record<string, unknown> = {}) {
    const account: any = {
        internal_ref: "account-1",
        user_internal_ref: "donor-1",
        account_number: "0000000002",
        account_holder_name: "Ada Lovelace",
        account_alias: "Ada's giving account",
        currency: "USD",
        status: "created",
        ...overrides,
    };
    // save() persists the (mutated) entity and returns it, as TypeORM does.
    account.save = vi.fn().mockImplementation(async () => account);
    return account;
}

describe("PATCH /api/ledger/accounts/:internal_ref", () => {
    it("updates the provided fields and returns 200", async () => {
        const stored = makeStoredAccount();
        mockedAccount.findOneBy.mockResolvedValue(stored);

        const res = await request(app)
            .patch("/api/ledger/accounts/account-1")
            .send({ account_alias: "Rainy day fund", status: "active" });

        expect(res.status).toBe(200);
        expect(res.body.message).toBe("Account updated successfully!");
        expect(res.body.account).toMatchObject({
            internal_ref: "account-1",
            account_alias: "Rainy day fund",
            status: "active",
            // Untouched fields are preserved.
            account_holder_name: "Ada Lovelace",
            currency: "USD",
        });
        expect(stored.save).toHaveBeenCalledOnce();
        expect(mockedAccount.findOneBy).toHaveBeenCalledWith({ internal_ref: "account-1" });
    });

    it("returns 422 when no editable field is provided", async () => {
        const res = await request(app).patch("/api/ledger/accounts/account-1").send({});

        expect(res.status).toBe(422);
        expect(res.body.message).toContain("At least one editable field");
        expect(mockedAccount.findOneBy).not.toHaveBeenCalled();
    });

    it("returns 422 for an invalid status", async () => {
        const res = await request(app)
            .patch("/api/ledger/accounts/account-1")
            .send({ status: "frozen" });

        expect(res.status).toBe(422);
        expect(res.body.message).toBe("status must be one of: created, active, suspended, deleted");
        expect(mockedAccount.findOneBy).not.toHaveBeenCalled();
    });

    it("returns 422 for an invalid currency", async () => {
        const res = await request(app)
            .patch("/api/ledger/accounts/account-1")
            .send({ currency: "dollars" });

        expect(res.status).toBe(422);
        expect(res.body.message).toBe("currency must be a valid 3-letter ISO currency code");
        expect(mockedAccount.findOneBy).not.toHaveBeenCalled();
    });

    it("returns 404 when the account does not exist", async () => {
        mockedAccount.findOneBy.mockResolvedValue(null);

        const res = await request(app)
            .patch("/api/ledger/accounts/missing-ref")
            .send({ status: "suspended" });

        expect(res.status).toBe(404);
        expect(res.body.message).toBe("Account does not exist");
    });
});

function buildAppWithUser(internal_ref: string) {
    const app = express();
    app.use(express.urlencoded({ extended: true }));
    app.use(express.json());
    app.use((req, _res, next) => {
        (req as unknown as { user: { internal_ref: string; roles: string[] } }).user = {
            internal_ref,
            roles: ["admin"],
        };
        next();
    });
    app.use("/api/ledger", ledgerRouter);
    return app;
}

describe("account auditing stamps", () => {
    it("stamps created_by and modified_by from the authenticated caller on create", async () => {
        const authedApp = buildAppWithUser("admin-1");

        await request(authedApp).post("/api/ledger/accounts").send(validAccount);

        const createArg = mockedAccount.create.mock.calls[0][0];
        expect(createArg.created_by).toBe("admin-1");
        expect(createArg.modified_by).toBe("admin-1");
    });

    it("leaves created_by/modified_by null when there is no authenticated caller", async () => {
        await request(app).post("/api/ledger/accounts").send(validAccount);

        const createArg = mockedAccount.create.mock.calls[0][0];
        expect(createArg.created_by ?? null).toBeNull();
        expect(createArg.modified_by ?? null).toBeNull();
    });

    it("stamps modified_by on edit from the authenticated caller", async () => {
        const stored = makeStoredAccount();
        mockedAccount.findOneBy.mockResolvedValue(stored);
        const authedApp = buildAppWithUser("admin-2");

        await request(authedApp)
            .patch("/api/ledger/accounts/account-1")
            .send({ account_alias: "Rainy day fund" });

        expect(stored.modified_by).toBe("admin-2");
    });
});
