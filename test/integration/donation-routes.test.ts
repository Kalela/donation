import { describe, it, expect, vi, beforeEach } from "vitest";
import express from "express";
import request from "supertest";
import jwt from "jsonwebtoken";

// Mock the TypeORM entities so the route layer can be exercised without a DB.
vi.mock("../../src/domain/ledger/data/account", () => ({
    Account: { findOneBy: vi.fn() },
}));
vi.mock("../../src/domain/donation/data/donation", () => ({
    Donation: { create: vi.fn() },
}));
vi.mock("../../src/domain/payment/data/payment", () => ({
    Payment: { create: vi.fn() },
}));

import donationRouter from "../../src/routes/donation/donation";
import { Account } from "../../src/domain/ledger/data/account";
import { Donation } from "../../src/domain/donation/data/donation";
import { Payment } from "../../src/domain/payment/data/payment";

const mockedAccount = Account as unknown as { findOneBy: ReturnType<typeof vi.fn> };
const mockedDonation = Donation as unknown as { create: ReturnType<typeof vi.fn> };
const mockedPayment = Payment as unknown as { create: ReturnType<typeof vi.fn> };

function buildApp() {
    const app = express();
    app.use(express.urlencoded({ extended: true }));
    app.use(express.json());
    app.use("/api/donations", donationRouter);
    return app;
}

const app = buildApp();

const DONOR_REF = "donor-1";
const DONOR_ACCOUNT_REF = "donor-account-1";
const OVERRIDE_ACCOUNT_REF = "donor-account-2";
const GIVE_DIRECTLY_REF = "charity-gd";
const EA_FUNDS_REF = "charity-ea";

function tokenFor(internalRef: string) {
    return jwt.sign({ internalRef, roles: ["donor"] }, process.env.JWT_SECRET!, {
        expiresIn: "1d",
    });
}

const validBody = {
    amount: { amount: "100", currency: { code: "USD", base: 10, exponent: 2 } },
    split: [
        { percentage: 60, charityInternalRef: GIVE_DIRECTLY_REF },
        { percentage: 40, charityInternalRef: EA_FUNDS_REF },
    ],
};

function makeAccount(overrides: Record<string, unknown>) {
    return {
        internalRef: "account-x",
        userInternalRef: null,
        charityInternalRef: null,
        status: "active",
        currency: "USD",
        ...overrides,
    };
}

beforeEach(() => {
    vi.clearAllMocks();

    // Account lookup resolves by the fields the service queries on.
    mockedAccount.findOneBy.mockImplementation(async (where: any) => {
        if (where.internalRef === OVERRIDE_ACCOUNT_REF) {
            return makeAccount({ internalRef: OVERRIDE_ACCOUNT_REF, userInternalRef: DONOR_REF });
        }
        if (where.userInternalRef === DONOR_REF) {
            return makeAccount({ internalRef: DONOR_ACCOUNT_REF, userInternalRef: DONOR_REF });
        }
        if (where.charityInternalRef === GIVE_DIRECTLY_REF) {
            return makeAccount({ internalRef: "gd-account", charityInternalRef: GIVE_DIRECTLY_REF });
        }
        if (where.charityInternalRef === EA_FUNDS_REF) {
            return makeAccount({ internalRef: "ea-account", charityInternalRef: EA_FUNDS_REF });
        }
        return null;
    });

    mockedDonation.create.mockImplementation((data: any) => {
        const donation: any = { ...data, internalRef: "donation-1" };
        donation.save = vi.fn().mockImplementation(async () => donation);
        return donation;
    });

    let paymentSeq = 0;
    mockedPayment.create.mockImplementation((data: any) => {
        paymentSeq += 1;
        const payment: any = { ...data, internalRef: `payment-${paymentSeq}` };
        payment.save = vi.fn().mockImplementation(async () => payment);
        return payment;
    });
});

describe("POST /api/donations", () => {
    it("splits the amount across charities, creates payments and moves the donation to executing", async () => {
        const res = await request(app)
            .post("/api/donations")
            .set("Authorization", `Bearer ${tokenFor(DONOR_REF)}`)
            .send(validBody);

        expect(res.status).toBe(201);
        expect(res.body.message).toBe("Donation created successfully!");
        expect(res.body.donation.status).toBe("executing");

        // Two payments, one per charity, with the amount split 60/40.
        expect(mockedPayment.create).toHaveBeenCalledTimes(2);
        const payments = mockedPayment.create.mock.calls.map((c) => c[0]);

        const gdPayment = payments.find((p) => p.counterPartyAccountInternalRef === "gd-account");
        const eaPayment = payments.find((p) => p.counterPartyAccountInternalRef === "ea-account");

        expect(gdPayment.amount).toBe("60");
        expect(eaPayment.amount).toBe("40");

        // Payments order from the donor's default account.
        expect(gdPayment.orderingPartyAccountInternalRef).toBe(DONOR_ACCOUNT_REF);
        expect(eaPayment.orderingPartyAccountInternalRef).toBe(DONOR_ACCOUNT_REF);
        expect(gdPayment.donationInternalRef).toBe("donation-1");
        expect(gdPayment.currency).toBe("USD");

        // The donation is persisted and then flipped to executing.
        const donation = mockedDonation.create.mock.calls[0][0];
        expect(donation.status).toBe("created");
        const stored = await mockedDonation.create.mock.results[0].value;
        expect(stored.status).toBe("executing");
    });

    it("stamps createdBy and modifiedBy on the donation and payments from the caller", async () => {
        await request(app)
            .post("/api/donations")
            .set("Authorization", `Bearer ${tokenFor(DONOR_REF)}`)
            .send(validBody);

        const donation = mockedDonation.create.mock.calls[0][0];
        expect(donation.createdBy).toBe(DONOR_REF);
        expect(donation.modifiedBy).toBe(DONOR_REF);

        const payments = mockedPayment.create.mock.calls.map((c) => c[0]);
        expect(payments.length).toBeGreaterThan(0);
        expect(payments.every((p) => p.createdBy === DONOR_REF && p.modifiedBy === DONOR_REF)).toBe(true);
    });

    it("uses the supplied account internal ref instead of the default", async () => {
        const res = await request(app)
            .post("/api/donations")
            .set("Authorization", `Bearer ${tokenFor(DONOR_REF)}`)
            .send({ ...validBody, accountInternalRef: OVERRIDE_ACCOUNT_REF });

        expect(res.status).toBe(201);
        const payments = mockedPayment.create.mock.calls.map((c) => c[0]);
        expect(payments.every((p) => p.orderingPartyAccountInternalRef === OVERRIDE_ACCOUNT_REF)).toBe(true);
    });

    it("returns 422 when the split percentages do not add up to 100", async () => {
        const res = await request(app)
            .post("/api/donations")
            .set("Authorization", `Bearer ${tokenFor(DONOR_REF)}`)
            .send({
                ...validBody,
                split: [
                    { percentage: 60, charityInternalRef: GIVE_DIRECTLY_REF },
                    { percentage: 30, charityInternalRef: EA_FUNDS_REF },
                ],
            });

        expect(res.status).toBe(422);
        expect(res.body.message).toContain("100");
        expect(mockedPayment.create).not.toHaveBeenCalled();
    });

    it("returns 422 when the split is empty", async () => {
        const res = await request(app)
            .post("/api/donations")
            .set("Authorization", `Bearer ${tokenFor(DONOR_REF)}`)
            .send({ ...validBody, split: [] });

        expect(res.status).toBe(422);
        expect(mockedDonation.create).not.toHaveBeenCalled();
    });

    it("returns 404 when the donor has no default account", async () => {
        mockedAccount.findOneBy.mockImplementation(async (where: any) => {
            if (where.userInternalRef) return null; // donor has no account
            if (where.charityInternalRef === GIVE_DIRECTLY_REF) return makeAccount({ internalRef: "gd-account" });
            if (where.charityInternalRef === EA_FUNDS_REF) return makeAccount({ internalRef: "ea-account" });
            return null;
        });

        const res = await request(app)
            .post("/api/donations")
            .set("Authorization", `Bearer ${tokenFor(DONOR_REF)}`)
            .send(validBody);

        expect(res.status).toBe(404);
        expect(mockedPayment.create).not.toHaveBeenCalled();
    });

    it("returns 404 when a charity in the split has no default account", async () => {
        mockedAccount.findOneBy.mockImplementation(async (where: any) => {
            if (where.userInternalRef === DONOR_REF) {
                return makeAccount({ internalRef: DONOR_ACCOUNT_REF, userInternalRef: DONOR_REF });
            }
            if (where.charityInternalRef === GIVE_DIRECTLY_REF) return makeAccount({ internalRef: "gd-account" });
            return null; // EA funds has no account
        });

        const res = await request(app)
            .post("/api/donations")
            .set("Authorization", `Bearer ${tokenFor(DONOR_REF)}`)
            .send(validBody);

        expect(res.status).toBe(404);
        expect(res.body.message).toContain(EA_FUNDS_REF);
        expect(mockedPayment.create).not.toHaveBeenCalled();
    });

    it("returns 403 when the supplied account does not belong to the donor", async () => {
        mockedAccount.findOneBy.mockImplementation(async (where: any) => {
            if (where.internalRef === OVERRIDE_ACCOUNT_REF) {
                return makeAccount({ internalRef: OVERRIDE_ACCOUNT_REF, userInternalRef: "someone-else" });
            }
            return null;
        });

        const res = await request(app)
            .post("/api/donations")
            .set("Authorization", `Bearer ${tokenFor(DONOR_REF)}`)
            .send({ ...validBody, accountInternalRef: OVERRIDE_ACCOUNT_REF });

        expect(res.status).toBe(403);
        expect(mockedPayment.create).not.toHaveBeenCalled();
    });

    it("returns 401 when no auth token is provided", async () => {
        const res = await request(app).post("/api/donations").send(validBody);

        expect(res.status).toBe(401);
        expect(mockedDonation.create).not.toHaveBeenCalled();
    });
});
