import { Request, Response } from "express";
import { User } from "../data/user";
import { Role } from "../data/role";
import { UserRole } from "../data/user_role";
import { In } from "typeorm";
import jwt from "jsonwebtoken";
import ValidationError from "../error/validation-error";
import PlatformError from "../error/platform-error";
import { LoginRequest } from "../../../routes/auth/models/login-request";

export class LoginService {
    url = '/login'
    loginDonor = async (req: Request, res: Response) => {
        try {
            const request = req.body as LoginRequest;
            this.validateFields(request)
            const user = await this.authenticate(request)
            const roles = await this.getRoles(user)
            const token = this.generateToken(user, roles)

            return res.status(200).json({
                message: 'Login successful!',
                token,
            });
        } catch (error) {
            console.log('Error: ', error);
            if (error instanceof ValidationError || error instanceof PlatformError) {
                res.status(error.statusCode).json({ message: error.message });
            } else {
                res.status(500).json({ message: 'Internal server error' });
            }
        }
    }

    private validateFields(request: LoginRequest): void {
        const { email, password } = request
        const requiredFields = { email, password };
        const invalidFields = Object.entries(requiredFields)
            .filter(([, value]) => value === undefined || value === null || typeof value !== 'string' || value.trim() === '')
            .map(([field]) => field);

        if (invalidFields.length > 0) {
            throw new ValidationError(`These fields are required and cannot be null or empty: ${invalidFields.join(', ')}`, 422)
        }
    }

    private async authenticate(request: LoginRequest): Promise<User> {
        const { email, password } = request;
        const existingUser = await User.findOneBy({ email });
        if (!existingUser) {
            throw new ValidationError('Invalid credentials', 404)
        }

        const isMatch = await existingUser.isValidPassword(password);
        if (!isMatch) {
            throw new ValidationError('Invalid credentials', 400)
        }

        return existingUser;
    }

    private async getRoles(user: User): Promise<string[]> {
        const userRoleRows = await UserRole.findBy({
            user_internal_ref: user.internal_ref,
            status: "active",
        });
        const roleRefs = userRoleRows.map((userRole) => userRole.role_internal_ref);

        return roleRefs.length
            ? (await Role.findBy({ internal_ref: In(roleRefs) })).map((role) => role.value)
            : [];
    }

    private generateToken(user: User, roles: string[]): string {
        return jwt.sign(
            { internal_ref: user.internal_ref, roles },
            process.env.JWT_SECRET!,
            { expiresIn: '1d' }
        );
    }
}
