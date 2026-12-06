import { describe, it, expect, vi, beforeEach } from "vitest";
import express from "express";
import request from "supertest";
import jwt from "jsonwebtoken";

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

function tokenFor(internalRef: string, roles: string[]) {
    return jwt.sign({ internalRef, roles }, process.env.JWT_SECRET!, { expiresIn: "1d" });
}

function adminBearer(internalRef = "admin-1") {
    return `Bearer ${tokenFor(internalRef, ["admin"])}`;
}

const validAccount = {
    userInternalRef: "donor-1",
    accountNumber: "0000000002",
    accountHolderName: "Ada Lovelace",
    accountAlias: "Ada's giving account",
    currency: "USD",
};

beforeEach(() => {
    vi.clearAllMocks();
    // Sensible happy-path defaults; individual tests override as needed.
    mockedUser.findOneBy.mockResolvedValue({ internalRef: "donor-1" });
    mockedRole.findOneBy.mockResolvedValue({ internalRef: "role-donor" });
    mockedUserRole.findOneBy.mockResolvedValue({ status: "active" });
    mockedAccount.findOneBy.mockResolvedValue(null);
    mockedAccount.create.mockImplementation((data: any) => {
        const account: any = { ...data, internalRef: "account-1" };
        account.save = vi.fn().mockResolvedValue(account);
        return account;
    });
});

describe("ledger route authentication and authorization", () => {
    it("rejects account creation with 401 when no token is provided", async () => {
        const res = await request(app).post("/api/ledger/accounts").send(validAccount);

        expect(res.status).toBe(401);
        expect(mockedAccount.create).not.toHaveBeenCalled();
    });

    it("rejects account edits with 401 when no token is provided", async () => {
        const res = await request(app)
            .patch("/api/ledger/accounts/account-1")
            .send({ accountAlias: "Rainy day fund" });

        expect(res.status).toBe(401);
        expect(mockedAccount.findOneBy).not.toHaveBeenCalled();
    });

    it("rejects account creation with 403 for a non-admin caller", async () => {
        const res = await request(app)
            .post("/api/ledger/accounts")
            .set("Authorization", `Bearer ${tokenFor("donor-1", ["donor"])}`)
            .send(validAccount);

        expect(res.status).toBe(403);
        expect(res.body.message).toBe("Access denied");
        expect(mockedAccount.create).not.toHaveBeenCalled();
    });

    it("rejects account edits with 403 for a non-admin caller", async () => {
        const res = await request(app)
            .patch("/api/ledger/accounts/account-1")
            .set("Authorization", `Bearer ${tokenFor("donor-1", ["donor"])}`)
            .send({ accountAlias: "Rainy day fund" });

        expect(res.status).toBe(403);
        expect(res.body.message).toBe("Access denied");
        expect(mockedAccount.findOneBy).not.toHaveBeenCalled();
    });
});

describe("POST /api/ledger/accounts", () => {
    it("creates an account for an existing donor and returns 201", async () => {
        const res = await request(app)
            .post("/api/ledger/accounts")
            .set("Authorization", adminBearer())
            .send(validAccount);

        expect(res.status).toBe(201);
        expect(res.body.message).toBe("Account created successfully!");
        expect(res.body.account).toMatchObject({
            internalRef: "account-1",
            userInternalRef: "donor-1",
            accountNumber: "0000000002",
            accountHolderName: "Ada Lovelace",
            accountAlias: "Ada's giving account",
            currency: "USD",
            status: "created",
        });

        // New accounts start in the "created" status.
        expect(mockedAccount.create.mock.calls[0][0].status).toBe("created");

        // The donor role is resolved and checked using the user's ref.
        expect(mockedUserRole.findOneBy).toHaveBeenCalledWith({
            userInternalRef: "donor-1",
            roleInternalRef: "role-donor",
            status: "active",
        });

        // The account is persisted against the donor, not a charity.
        const createArg = mockedAccount.create.mock.calls[0][0];
        expect(createArg.userInternalRef).toBe("donor-1");
        expect(createArg.charityInternalRef).toBeNull();
    });

    it("returns 422 and lists the missing required fields", async () => {
        const res = await request(app)
            .post("/api/ledger/accounts")
            .set("Authorization", adminBearer())
            .send({ currency: "USD" });

        expect(res.status).toBe(422);
        expect(res.body.message).toContain("userInternalRef");
        expect(res.body.message).toContain("accountNumber");
        expect(res.body.message).toContain("accountHolderName");
        expect(res.body.message).toContain("accountAlias");
        expect(mockedUser.findOneBy).not.toHaveBeenCalled();
    });

    it("returns 422 for an invalid currency code", async () => {
        const res = await request(app)
            .post("/api/ledger/accounts")
            .set("Authorization", adminBearer())
            .send({ ...validAccount, currency: "dollars" });

        expect(res.status).toBe(422);
        expect(res.body.message).toBe("currency must be a valid 3-letter ISO currency code");
        expect(mockedUser.findOneBy).not.toHaveBeenCalled();
    });

    it("returns 404 when the donor does not exist", async () => {
        mockedUser.findOneBy.mockResolvedValue(null);

        const res = await request(app)
            .post("/api/ledger/accounts")
            .set("Authorization", adminBearer())
            .send(validAccount);

        expect(res.status).toBe(404);
        expect(res.body.message).toBe("Donor does not exist");
        expect(mockedAccount.create).not.toHaveBeenCalled();
    });

    it("returns 403 when the user is not a donor", async () => {
        mockedUserRole.findOneBy.mockResolvedValue(null);

        const res = await request(app)
            .post("/api/ledger/accounts")
            .set("Authorization", adminBearer())
            .send(validAccount);

        expect(res.status).toBe(403);
        expect(res.body.message).toBe("User is not a donor");
        expect(mockedAccount.create).not.toHaveBeenCalled();
    });

    it("returns 500 when the donor role has not been seeded", async () => {
        mockedRole.findOneBy.mockResolvedValue(null);

        const res = await request(app)
            .post("/api/ledger/accounts")
            .set("Authorization", adminBearer())
            .send(validAccount);

        expect(res.status).toBe(500);
        expect(res.body.message).toBe("Donor role not seeded");
        expect(mockedAccount.create).not.toHaveBeenCalled();
    });

    it("returns 400 when an account with the same number already exists", async () => {
        mockedAccount.findOneBy.mockResolvedValue({ id: 1, accountNumber: validAccount.accountNumber });

        const res = await request(app)
            .post("/api/ledger/accounts")
            .set("Authorization", adminBearer())
            .send(validAccount);

        expect(res.status).toBe(400);
        expect(res.body.message).toBe("Account already exists");
        expect(mockedAccount.create).not.toHaveBeenCalled();
    });
});

function makeStoredAccount(overrides: Record<string, unknown> = {}) {
    const account: any = {
        internalRef: "account-1",
        userInternalRef: "donor-1",
        accountNumber: "0000000002",
        accountHolderName: "Ada Lovelace",
        accountAlias: "Ada's giving account",
        currency: "USD",
        status: "created",
        ...overrides,
    };
    // save() persists the (mutated) entity and returns it, as TypeORM does.
    account.save = vi.fn().mockImplementation(async () => account);
    return account;
}

describe("PATCH /api/ledger/accounts/:internalRef", () => {
    it("updates the provided fields and returns 200", async () => {
        const stored = makeStoredAccount();
        mockedAccount.findOneBy.mockResolvedValue(stored);

        const res = await request(app)
            .patch("/api/ledger/accounts/account-1")
            .set("Authorization", adminBearer())
            .send({ accountAlias: "Rainy day fund", status: "active" });

        expect(res.status).toBe(200);
        expect(res.body.message).toBe("Account updated successfully!");
        expect(res.body.account).toMatchObject({
            internalRef: "account-1",
            accountAlias: "Rainy day fund",
            status: "active",
            // Untouched fields are preserved.
            accountHolderName: "Ada Lovelace",
            currency: "USD",
        });
        expect(stored.save).toHaveBeenCalledOnce();
        expect(mockedAccount.findOneBy).toHaveBeenCalledWith({ internalRef: "account-1" });
    });

    it("returns 422 when no editable field is provided", async () => {
        const res = await request(app)
            .patch("/api/ledger/accounts/account-1")
            .set("Authorization", adminBearer())
            .send({});

        expect(res.status).toBe(422);
        expect(res.body.message).toContain("At least one editable field");
        expect(mockedAccount.findOneBy).not.toHaveBeenCalled();
    });

    it("returns 422 for an invalid status", async () => {
        const res = await request(app)
            .patch("/api/ledger/accounts/account-1")
            .set("Authorization", adminBearer())
            .send({ status: "frozen" });

        expect(res.status).toBe(422);
        expect(res.body.message).toBe("status must be one of: created, active, suspended, deleted");
        expect(mockedAccount.findOneBy).not.toHaveBeenCalled();
    });

    it("returns 422 for an invalid currency", async () => {
        const res = await request(app)
            .patch("/api/ledger/accounts/account-1")
            .set("Authorization", adminBearer())
            .send({ currency: "dollars" });

        expect(res.status).toBe(422);
        expect(res.body.message).toBe("currency must be a valid 3-letter ISO currency code");
        expect(mockedAccount.findOneBy).not.toHaveBeenCalled();
    });

    it("returns 404 when the account does not exist", async () => {
        mockedAccount.findOneBy.mockResolvedValue(null);

        const res = await request(app)
            .patch("/api/ledger/accounts/missing-ref")
            .set("Authorization", adminBearer())
            .send({ status: "suspended" });

        expect(res.status).toBe(404);
        expect(res.body.message).toBe("Account does not exist");
    });
});

describe("account auditing stamps", () => {
    it("stamps createdBy and modifiedBy from the authenticated caller on create", async () => {
        await request(app)
            .post("/api/ledger/accounts")
            .set("Authorization", adminBearer("admin-1"))
            .send(validAccount);

        const createArg = mockedAccount.create.mock.calls[0][0];
        expect(createArg.createdBy).toBe("admin-1");
        expect(createArg.modifiedBy).toBe("admin-1");
    });

    it("stamps modifiedBy on edit from the authenticated caller", async () => {
        const stored = makeStoredAccount();
        mockedAccount.findOneBy.mockResolvedValue(stored);

        await request(app)
            .patch("/api/ledger/accounts/account-1")
            .set("Authorization", adminBearer("admin-2"))
            .send({ accountAlias: "Rainy day fund" });

        expect(stored.modifiedBy).toBe("admin-2");
    });
});
