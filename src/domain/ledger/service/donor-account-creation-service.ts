import { DonorAccountCreationRequest } from "../../../routes/ledger/models/donor-account-creation-request";
import { Request, Response } from "express";
import { User } from "../../auth/data/user";
import { Role } from "../../auth/data/role";
import { UserRole } from "../../auth/data/user_role";
import { Account } from "../data/account";
import { AccountStatus } from "../data/enums";
import ValidationError from "../../auth/error/validation-error";
import PlatformError from "../../auth/error/platform-error";

export class DonorAccountCreationService {
    url = '/accounts'
    createAccount = async (req: Request, res: Response) => {
        try {
            const request = req.body as DonorAccountCreationRequest;
            this.validateFields(request)
            this.validateCurrency(request.currency)
            await this.validateDonorExistance(request.user_internal_ref)
            await this.validateDonorRole(request.user_internal_ref)
            await this.validateAccountAvailability(request.account_number)
            const newAccount = await this.saveAccount(request, req.user?.internal_ref ?? null);

            return res.status(201).json({
                message: 'Account created successfully!',
                account: {
                    internal_ref: newAccount.internal_ref,
                    user_internal_ref: newAccount.user_internal_ref,
                    account_number: newAccount.account_number,
                    account_holder_name: newAccount.account_holder_name,
                    account_alias: newAccount.account_alias,
                    currency: newAccount.currency,
                    status: newAccount.status,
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

    private validateFields(request: DonorAccountCreationRequest): void {
        const { user_internal_ref, account_number, account_holder_name, account_alias, currency } = request
        const requiredFields = { user_internal_ref, account_number, account_holder_name, account_alias, currency };
        const invalidFields = Object.entries(requiredFields)
            .filter(([, value]) => value === undefined || value === null || typeof value !== 'string' || value.trim() === '')
            .map(([field]) => field);

        if (invalidFields.length > 0) {
            throw new ValidationError(`These fields are required and cannot be null or empty: ${invalidFields.join(', ')}`, 422)
        }
    }

    private validateCurrency(currency: string): void {
        const currencyPattern = /^[A-Z]{3}$/;
        if (!currencyPattern.test(currency)) {
            throw new ValidationError('currency must be a valid 3-letter ISO currency code', 422)
        }
    }

    private async validateDonorExistance(user_internal_ref: string): Promise<void> {
        const donor = await User.findOneBy({ internal_ref: user_internal_ref });

        if (!donor) {
            throw new ValidationError('Donor does not exist', 404)
        }
    }

    private async validateDonorRole(user_internal_ref: string): Promise<void> {
        const donorRole = await Role.findOneBy({ value: "donor" });
        if (!donorRole) {
            throw new PlatformError("Donor role not seeded", 500)
        }

        const donorGrant = await UserRole.findOneBy({
            user_internal_ref,
            role_internal_ref: donorRole.internal_ref,
            status: "active",
        });
        if (!donorGrant) {
            throw new ValidationError('User is not a donor', 403)
        }
    }

    private async validateAccountAvailability(account_number: string): Promise<void> {
        const existingAccount = await Account.findOneBy({ account_number });

        if (existingAccount) {
            throw new ValidationError('Account already exists', 400)
        }
    }

    private async saveAccount(request: DonorAccountCreationRequest, actor: string | null): Promise<Account> {
        const { user_internal_ref, account_number, account_holder_name, account_alias, currency } = request;

        const newAccount = await Account.create({
            user_internal_ref,
            charity_internal_ref: null,
            account_number,
            account_holder_name,
            account_alias,
            currency,
            status: AccountStatus.created,
            created_by: actor,
            modified_by: actor,
        });

        return await newAccount.save()
    }
}
