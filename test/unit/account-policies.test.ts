import { describe, it, expect } from "vitest";
import { AuthorizationService } from "../../src/domain/auth/authorization/authorization-service";
import {
    registerAccountPolicies,
    ACCOUNT_CREATE,
    ACCOUNT_EDIT,
} from "../../src/domain/auth/authorization/account-policies";
import type { AuthUser } from "../../src/domain/auth/middleware/model";

function service() {
    const s = new AuthorizationService();
    registerAccountPolicies(s);
    return s;
}

const donor: AuthUser = { internalRef: "donor-1", roles: ["donor"] };
const admin: AuthUser = { internalRef: "admin-1", roles: ["admin"] };

describe("account policies", () => {
    it("allows account:create for a donor", async () => {
        const decision = await service().check(donor, ACCOUNT_CREATE);
        expect(decision.allowed).toBe(true);
    });

    it("denies account:create for a non-donor", async () => {
        const decision = await service().check(admin, ACCOUNT_CREATE);
        expect(decision.allowed).toBe(false);
    });

    it("allows account:edit for the owning donor", async () => {
        const decision = await service().check(donor, ACCOUNT_EDIT, { userInternalRef: "donor-1" });
        expect(decision.allowed).toBe(true);
    });

    it("denies account:edit for a non-owner", async () => {
        const other: AuthUser = { internalRef: "donor-2", roles: ["donor"] };
        const decision = await service().check(other, ACCOUNT_EDIT, { userInternalRef: "donor-1" });
        expect(decision.allowed).toBe(false);
    });

    it("denies account:edit for a charity account (no owning donor)", async () => {
        const decision = await service().check(donor, ACCOUNT_EDIT, { userInternalRef: null });
        expect(decision.allowed).toBe(false);
    });
});
