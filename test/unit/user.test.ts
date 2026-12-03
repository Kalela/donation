import { describe, it, expect } from "vitest";
import bcrypt from "bcryptjs";
import { User } from "../../src/domain/auth/data/user";

describe("User.isValidPassword", () => {
    it("returns true when the password matches the stored hash", async () => {
        const user = new User();
        user.password = await bcrypt.hash("correct-horse", 10);

        await expect(user.isValidPassword("correct-horse")).resolves.toBe(true);
    });

    it("returns false when the password does not match the stored hash", async () => {
        const user = new User();
        user.password = await bcrypt.hash("correct-horse", 10);

        await expect(user.isValidPassword("wrong-password")).resolves.toBe(false);
    });
});
