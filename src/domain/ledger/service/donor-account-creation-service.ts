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
            // Ownership is the authenticated donor, never a client-supplied ref:
            // verifyToken + authorize(account:create) guarantee req.user here.
            const owner = req.user!.internalRef;
            this.validateFields(request)
            this.validateCurrency(request.currency)
            await this.validateDonorExistance(owner)
            await this.validateDonorRole(owner)
            await this.validateAccountAvailability(request.accountNumber)
            const newAccount = await this.saveAccount(request, owner);

            return res.status(201).json({
                message: 'Account created successfully!',
                account: {
                    internalRef: newAccount.internalRef,
                    userInternalRef: newAccount.userInternalRef,
                    accountNumber: newAccount.accountNumber,
                    accountHolderName: newAccount.accountHolderName,
                    accountAlias: newAccount.accountAlias,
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
        const { accountNumber, accountHolderName, accountAlias, currency } = request
        const requiredFields = { accountNumber, accountHolderName, accountAlias, currency };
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

    private async validateDonorExistance(userInternalRef: string): Promise<void> {
        const donor = await User.findOneBy({ internalRef: userInternalRef });

        if (!donor) {
            throw new ValidationError('Donor does not exist', 404)
        }
    }

    private async validateDonorRole(userInternalRef: string): Promise<void> {
        const donorRole = await Role.findOneBy({ value: "donor" });
        if (!donorRole) {
            throw new PlatformError("Donor role not seeded", 500)
        }

        const donorGrant = await UserRole.findOneBy({
            userInternalRef,
            roleInternalRef: donorRole.internalRef,
            status: "active",
        });
        if (!donorGrant) {
            throw new ValidationError('User is not a donor', 403)
        }
    }

    private async validateAccountAvailability(accountNumber: string): Promise<void> {
        const existingAccount = await Account.findOneBy({ accountNumber });

        if (existingAccount) {
            throw new ValidationError('Account already exists', 400)
        }
    }

    private async saveAccount(request: DonorAccountCreationRequest, owner: string): Promise<Account> {
        const { accountNumber, accountHolderName, accountAlias, currency } = request;

        const newAccount = await Account.create({
            userInternalRef: owner,
            charityInternalRef: null,
            accountNumber,
            accountHolderName,
            accountAlias,
            currency,
            status: AccountStatus.created,
            createdBy: owner,
            modifiedBy: owner,
        });

        return await newAccount.save()
    }
}
