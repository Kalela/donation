import { describe, it, expect, vi } from "vitest";
import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { verifyToken } from "../../src/domain/auth/middleware/auth";

function mockRes(): Response {
    const res = {} as Response;
    res.status = vi.fn().mockReturnValue(res) as any;
    res.json = vi.fn().mockReturnValue(res) as any;
    return res;
}

const SECRET = process.env.JWT_SECRET as string;

describe("verifyToken middleware", () => {
    it("returns 401 when no Authorization header is present", () => {
        const req = { headers: {} } as Request;
        const res = mockRes();
        const next = vi.fn() as unknown as NextFunction;

        verifyToken(req, res, next);

        expect(res.status).toHaveBeenCalledWith(401);
        expect(res.json).toHaveBeenCalledWith({ message: "No token provided" });
        expect(next).not.toHaveBeenCalled();
    });

    it("returns 403 when the token is invalid", () => {
        const req = { headers: { authorization: "Bearer not-a-real-token" } } as Request;
        const res = mockRes();
        const next = vi.fn() as unknown as NextFunction;

        verifyToken(req, res, next);

        expect(res.status).toHaveBeenCalledWith(403);
        expect(res.json).toHaveBeenCalledWith({ message: "Invalid or expired token" });
        expect(next).not.toHaveBeenCalled();
    });

    it("populates req.user and calls next() for a valid token", () => {
        const token = jwt.sign({ internal_ref: "u1", roles: ["donor"] }, SECRET);
        const req = { headers: { authorization: `Bearer ${token}` } } as Request;
        const res = mockRes();
        const next = vi.fn() as unknown as NextFunction;

        verifyToken(req, res, next);

        expect(next).toHaveBeenCalledTimes(1);
        expect(res.status).not.toHaveBeenCalled();
        expect(req.user?.internal_ref).toBe("u1");
        expect(req.user?.roles).toContain("donor");
    });
});
