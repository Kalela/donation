import { describe, it, expect, vi } from "vitest";
import type { Request, Response, NextFunction } from "express";
import { verifyRole } from "../../src/domain/auth/middleware/rbac";

function mockRes(): Response {
    const res = {} as Response;
    res.status = vi.fn().mockReturnValue(res) as any;
    res.json = vi.fn().mockReturnValue(res) as any;
    return res;
}

describe("verifyRole middleware", () => {
    it("returns 401 when no authenticated user is present", () => {
        const req = {} as Request;
        const res = mockRes();
        const next = vi.fn() as unknown as NextFunction;

        verifyRole(["admin"])(req, res, next);

        expect(res.status).toHaveBeenCalledWith(401);
        expect(res.json).toHaveBeenCalledWith({ message: "Unauthorized access" });
        expect(next).not.toHaveBeenCalled();
    });

    it("returns 403 when the user has none of the allowed roles", () => {
        const req = { user: { internal_ref: "u1", roles: ["donor"] } } as Request;
        const res = mockRes();
        const next = vi.fn() as unknown as NextFunction;

        verifyRole(["admin", "charity"])(req, res, next);

        expect(res.status).toHaveBeenCalledWith(403);
        expect(res.json).toHaveBeenCalledWith({ message: "Access denied" });
        expect(next).not.toHaveBeenCalled();
    });

    it("calls next() when the user holds at least one allowed role", () => {
        const req = { user: { internal_ref: "u1", roles: ["donor", "admin"] } } as Request;
        const res = mockRes();
        const next = vi.fn() as unknown as NextFunction;

        verifyRole(["admin"])(req, res, next);

        expect(next).toHaveBeenCalledTimes(1);
        expect(res.status).not.toHaveBeenCalled();
    });
});
