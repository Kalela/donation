import { describe, it, expect, vi, beforeEach } from "vitest";
import express from "express";
import request from "supertest";
import jwt from "jsonwebtoken";

// Mock the TypeORM entities so the route layer can be exercised without a DB.
vi.mock("../../src/domain/auth/data/user", () => ({
    User: { findOneBy: vi.fn(), create: vi.fn() },
}));
vi.mock("../../src/domain/auth/data/role", () => ({
    Role: { findOneBy: vi.fn(), findBy: vi.fn() },
}));
vi.mock("../../src/domain/auth/data/user_role", () => ({
    UserRole: { create: vi.fn(), findBy: vi.fn() },
}));

import authRouter from "../../src/routes/auth/auth";
import { User } from "../../src/domain/auth/data/user";
import { Role } from "../../src/domain/auth/data/role";
import { UserRole } from "../../src/domain/auth/data/user_role";

const mockedUser = User as unknown as {
    findOneBy: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
};
const mockedRole = Role as unknown as { findOneBy: ReturnType<typeof vi.fn>; findBy: ReturnType<typeof vi.fn> };
const mockedUserRole = UserRole as unknown as { create: ReturnType<typeof vi.fn>; findBy: ReturnType<typeof vi.fn> };

function buildApp() {
    const app = express();
    app.use(express.urlencoded({ extended: true }));
    app.use(express.json());
    app.use("/api/auth", authRouter);
    return app;
}

const app = buildApp();

const validDonor = {
    firstName: "Ada",
    lastName: "Lovelace",
    email: "ada@example.com",
    password: "s3cret-pass",
};

beforeEach(() => {
    vi.clearAllMocks();
    // Sensible happy-path defaults; individual tests override as needed.
    mockedUser.findOneBy.mockResolvedValue(null);
    mockedRole.findOneBy.mockResolvedValue({ internal_ref: "role-donor" });
    mockedUser.create.mockImplementation((data: any) => {
        const user: any = { ...data, internal_ref: "user-1" };
        user.save = vi.fn().mockResolvedValue(user);
        return user;
    });
    mockedUserRole.create.mockReturnValue({ save: vi.fn().mockResolvedValue(undefined) });
    mockedUserRole.findBy.mockResolvedValue([]);
    mockedRole.findBy.mockResolvedValue([]);
});

describe("POST /api/auth/donor/register", () => {
    it("registers a new donor and returns 201", async () => {
        const res = await request(app).post("/api/auth/donor/register").send(validDonor);

        expect(res.status).toBe(201);
        expect(res.body.message).toBe("Registration successful!");
        expect(res.body.user).toMatchObject({
            internal_ref: "user-1",
            firstName: "Ada",
            lastName: "Lovelace",
            email: "ada@example.com",
            role: "donor",
        });

        // Password must be hashed before persistence, never stored in plaintext.
        const createArg = mockedUser.create.mock.calls[0][0];
        expect(createArg.password).not.toBe(validDonor.password);
        expect(createArg.password.startsWith("$2")).toBe(true);

        // The donor role is linked using the newly saved user's ref.
        expect(mockedUserRole.create).toHaveBeenCalledWith({
            user_internal_ref: "user-1",
            role_internal_ref: "role-donor",
            status: "active",
        });
    });

    it("returns 422 and lists the missing required fields", async () => {
        const res = await request(app)
            .post("/api/auth/donor/register")
            .send({ email: "a@b.com" });

        expect(res.status).toBe(422);
        expect(res.body.message).toContain("firstName");
        expect(res.body.message).toContain("lastName");
        expect(res.body.message).toContain("password");
        expect(mockedUser.findOneBy).not.toHaveBeenCalled();
    });

    it("returns 422 for an invalid email address", async () => {
        const res = await request(app)
            .post("/api/auth/donor/register")
            .send({ ...validDonor, email: "not-an-email" });

        expect(res.status).toBe(422);
        expect(res.body.message).toBe("email must be a valid email address");
        expect(mockedUser.findOneBy).not.toHaveBeenCalled();
    });

    it("returns 400 when the user already exists", async () => {
        mockedUser.findOneBy.mockResolvedValue({ id: 1, email: validDonor.email });

        const res = await request(app).post("/api/auth/donor/register").send(validDonor);

        expect(res.status).toBe(400);
        expect(res.body.message).toBe("User already exists");
        expect(mockedUser.create).not.toHaveBeenCalled();
    });

    it("returns 500 when the donor role has not been seeded", async () => {
        mockedRole.findOneBy.mockResolvedValue(null);

        const res = await request(app).post("/api/auth/donor/register").send(validDonor);

        expect(res.status).toBe(500);
        expect(res.body.message).toBe("Donor role not seeded");
    });
});

describe("POST /api/auth/login", () => {
    it("returns 404 when no user matches the email", async () => {
        mockedUser.findOneBy.mockResolvedValue(null);

        const res = await request(app)
            .post("/api/auth/login")
            .send({ email: "ghost@example.com", password: "whatever" });

        expect(res.status).toBe(404);
        expect(res.body.message).toBe("Invalid credentials");
    });

    it("returns 400 when the password is incorrect", async () => {
        const isValidPassword = vi.fn().mockResolvedValue(false);
        mockedUser.findOneBy.mockResolvedValue({ internal_ref: "u1", userRoles: [], isValidPassword });

        const res = await request(app)
            .post("/api/auth/login")
            .send({ email: validDonor.email, password: "wrong" });

        expect(res.status).toBe(400);
        expect(res.body.message).toBe("Invalid credentials");
        expect(isValidPassword).toHaveBeenCalledWith("wrong");
    });

    it("returns 200 and a verifiable JWT for correct credentials", async () => {
        const isValidPassword = vi.fn().mockResolvedValue(true);
        mockedUser.findOneBy.mockResolvedValue({ internal_ref: "u1", isValidPassword });
        mockedUserRole.findBy.mockResolvedValue([{ role_internal_ref: "role-donor", status: "active" }]);
        mockedRole.findBy.mockResolvedValue([{ value: "donor" }]);

        const res = await request(app)
            .post("/api/auth/login")
            .send({ email: validDonor.email, password: "s3cret-pass" });

        expect(res.status).toBe(200);
        expect(res.body.message).toBe("Login successful!");
        expect(typeof res.body.token).toBe("string");

        // Only active role grants are resolved into the token.
        expect(mockedUserRole.findBy).toHaveBeenCalledWith({
            user_internal_ref: "u1",
            status: "active",
        });

        const decoded = jwt.verify(res.body.token, process.env.JWT_SECRET as string) as any;
        expect(decoded.internal_ref).toBe("u1");
        expect(decoded.roles).toEqual(["donor"]);
    });
});
