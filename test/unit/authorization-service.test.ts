import { describe, it, expect } from "vitest";
import { AuthorizationService } from "../../src/domain/auth/authorization/authorization-service";
import type { AuthUser } from "../../src/domain/auth/middleware/model";

const subject: AuthUser = { internalRef: "u1", roles: ["donor"] };

describe("AuthorizationService", () => {
    it("allows when the registered policy returns true", async () => {
        const service = new AuthorizationService();
        service.register("x:do", () => true);

        const decision = await service.check(subject, "x:do", { any: "resource" });

        expect(decision.allowed).toBe(true);
    });

    it("denies when the registered policy returns false", async () => {
        const service = new AuthorizationService();
        service.register("x:do", () => false);

        const decision = await service.check(subject, "x:do", {});

        expect(decision.allowed).toBe(false);
    });

    it("awaits async policies", async () => {
        const service = new AuthorizationService();
        service.register("x:do", async () => true);

        const decision = await service.check(subject, "x:do");

        expect(decision.allowed).toBe(true);
    });

    it("fails closed for an unregistered action", async () => {
        const service = new AuthorizationService();

        const decision = await service.check(subject, "nope");

        expect(decision.allowed).toBe(false);
        expect(decision.reason).toBeTruthy();
    });
});
