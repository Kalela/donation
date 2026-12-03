import { Request, Response } from "express";
import { User } from "../data/user";
import { Role } from "../data/role";
import bcrypt from "bcryptjs";
import { UserRole } from "../data/user_role";
import ValidationError from "../error/validation-error";
import PlatformError from "../error/platform-error";
import { RegistrationRequest } from "../../../routes/auth/models/registration-request";

export class RegistrationService {
    url = '/donor/register'
    registerDonor = async (req: Request, res: Response) => {
        try {
            const request = req.body as RegistrationRequest;
            this.validateFields(request)
            this.validateEmail(request.email)
            await this.validateExistance(request.email)
            const donorRole = await this.validateDonorRole()
            const newUser = await this.saveUser(request);

            await UserRole.create({
                user_internal_ref: newUser.internal_ref,  // only populated after save()
                role_internal_ref: donorRole.internal_ref,
                status: "active",
            }).save();

            return res.status(201).json({
                message: 'Registration successful!',
                user: {
                    internal_ref: newUser.internal_ref,
                    firstName: newUser.firstName,
                    lastName: newUser.lastName,
                    email: newUser.email,
                    role: 'donor'
                },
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

    private validateFields(request: RegistrationRequest): void {
        const { firstName, lastName, email, password } = request
        const requiredFields = { firstName, lastName, email, password };
        const invalidFields = Object.entries(requiredFields)
            .filter(([, value]) => value === undefined || value === null || typeof value !== 'string' || value.trim() === '')
            .map(([field]) => field);

        if (invalidFields.length > 0) {
            throw new ValidationError(`These fields are required and cannot be null or empty: ${invalidFields.join(', ')}`, 422)
        }
    }

    private validateEmail(email: string): void {
        const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailPattern.test(email)) {
            throw new ValidationError('email must be a valid email address', 422)
        }
    }

    private async validateExistance(email: string): Promise<void> {
        const existingUser = await User.findOneBy({ email });

        if (existingUser) {
            throw new ValidationError('User already exists', 400)
        }

    }

    private async validateDonorRole(): Promise<Role> {
        const donorRole = await Role.findOneBy({ value: "donor" });
        if (!donorRole) {
            throw new PlatformError("Donor role not seeded", 500)
        }

        return donorRole;
    }

    private async saveUser(request: RegistrationRequest): Promise<User> {
        const { firstName, lastName, email } = request;
        const passwordHash: string = await bcrypt.hash(request.password, 10);

        const newUser = await User.create({ firstName, lastName, email, password: passwordHash });

        return await newUser.save()
    }
}