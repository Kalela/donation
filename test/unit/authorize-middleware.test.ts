import { describe, it, expect, vi, beforeEach } from "vitest";
import type { Request, Response, NextFunction } from "express";

vi.mock("../../src/domain/auth/authorization", () => ({
    authorizer: { check: vi.fn() },
}));

import { authorize } from "../../src/domain/auth/middleware/authorize";
import { authorizer } from "../../src/domain/auth/authorization";

const mockedCheck = (authorizer as unknown as { check: ReturnType<typeof vi.fn> }).check;

function mockRes(): Response {
    const res = {} as Response;
    res.status = vi.fn().mockReturnValue(res) as any;
    res.json = vi.fn().mockReturnValue(res) as any;
    return res;
}

const user = { internalRef: "u1", roles: ["donor"] };

beforeEach(() => {
    vi.clearAllMocks();
});

describe("authorize middleware", () => {
    it("returns 401 when no user is present", async () => {
        const req = {} as Request;
        const res = mockRes();
        const next = vi.fn() as unknown as NextFunction;

        await authorize("x:do")(req, res, next);

        expect(res.status).toHaveBeenCalledWith(401);
        expect(next).not.toHaveBeenCalled();
    });

    it("returns 404 with the supplied message when the resource is missing", async () => {
        const req = { user } as unknown as Request;
        const res = mockRes();
        const next = vi.fn() as unknown as NextFunction;

        await authorize("x:do", async () => null, "Account does not exist")(req, res, next);

        expect(res.status).toHaveBeenCalledWith(404);
        expect(res.json).toHaveBeenCalledWith({ message: "Account does not exist" });
        expect(mockedCheck).not.toHaveBeenCalled();
        expect(next).not.toHaveBeenCalled();
    });

    it("returns 403 when the check denies", async () => {
        mockedCheck.mockResolvedValue({ allowed: false });
        const req = { user } as unknown as Request;
        const res = mockRes();
        const next = vi.fn() as unknown as NextFunction;

        await authorize("x:do")(req, res, next);

        expect(res.status).toHaveBeenCalledWith(403);
        expect(next).not.toHaveBeenCalled();
    });

    it("calls next and stashes the resource when the check allows", async () => {
        mockedCheck.mockResolvedValue({ allowed: true });
        const resource = { userInternalRef: "u1" };
        const req = { user } as unknown as Request;
        const res = mockRes();
        const next = vi.fn() as unknown as NextFunction;

        await authorize("x:do", async () => resource)(req, res, next);

        expect(next).toHaveBeenCalledTimes(1);
        expect(res.status).not.toHaveBeenCalled();
        expect((req as unknown as { resource: unknown }).resource).toBe(resource);
    });

    it("passes the loaded resource to the check", async () => {
        mockedCheck.mockResolvedValue({ allowed: true });
        const resource = { userInternalRef: "u1" };
        const req = { user } as unknown as Request;
        const res = mockRes();
        const next = vi.fn() as unknown as NextFunction;

        await authorize("x:do", async () => resource)(req, res, next);

        expect(mockedCheck).toHaveBeenCalledWith(user, "x:do", resource);
    });
});
