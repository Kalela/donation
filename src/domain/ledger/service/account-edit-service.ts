import { AccountEditRequest } from "../../../routes/ledger/models/account-edit-request";
import { Request, Response } from "express";
import { Account } from "../data/account";
import { AccountStatus } from "../data/enums";
import ValidationError from "../../auth/error/validation-error";

const EDITABLE_FIELDS = ['accountHolderName', 'accountAlias', 'currency', 'status'] as const;

export class AccountEditService {
    url = '/accounts/:internalRef'
    editAccount = async (req: Request, res: Response) => {
        try {
            const request = req.body as AccountEditRequest;
            this.validateFields(request)
            if (request.currency !== undefined) {
                this.validateCurrency(request.currency)
            }
            if (request.status !== undefined) {
                this.validateStatus(request.status)
            }
            const account = await this.findAccount(req.params.internalRef);
            const updatedAccount = await this.applyChanges(account, request, req.user?.internalRef ?? null);

            return res.status(200).json({
                message: 'Account updated successfully!',
                account: {
                    internalRef: updatedAccount.internalRef,
                    userInternalRef: updatedAccount.userInternalRef,
                    accountNumber: updatedAccount.accountNumber,
                    accountHolderName: updatedAccount.accountHolderName,
                    accountAlias: updatedAccount.accountAlias,
                    currency: updatedAccount.currency,
                    status: updatedAccount.status,
                },
            });
        } catch (error) {
            console.log('Error: ', error);
            if (error instanceof ValidationError) {
                res.status(error.statusCode).json({ message: error.message });
            } else {
                res.status(500).json({ message: 'Internal server error' });
            }
        }
    }

    private validateFields(request: AccountEditRequest): void {
        const providedFields = EDITABLE_FIELDS.filter((field) => request[field] !== undefined);

        if (providedFields.length === 0) {
            throw new ValidationError(`At least one editable field must be provided: ${EDITABLE_FIELDS.join(', ')}`, 422)
        }

        const invalidFields = providedFields
            .filter((field) => typeof request[field] !== 'string' || request[field]!.trim() === '')

        if (invalidFields.length > 0) {
            throw new ValidationError(`These fields cannot be null or empty: ${invalidFields.join(', ')}`, 422)
        }
    }

    private validateCurrency(currency: string): void {
        const currencyPattern = /^[A-Z]{3}$/;
        if (!currencyPattern.test(currency)) {
            throw new ValidationError('currency must be a valid 3-letter ISO currency code', 422)
        }
    }

    private validateStatus(status: string): void {
        if (!Object.values(AccountStatus).includes(status as AccountStatus)) {
            throw new ValidationError(`status must be one of: ${Object.values(AccountStatus).join(', ')}`, 422)
        }
    }

    private async findAccount(internalRef: string): Promise<Account> {
        const account = await Account.findOneBy({ internalRef });

        if (!account) {
            throw new ValidationError('Account does not exist', 404)
        }

        return account;
    }

    private async applyChanges(account: Account, request: AccountEditRequest, actor: string | null): Promise<Account> {
        account.modifiedBy = actor;

        if (request.accountHolderName !== undefined) {
            account.accountHolderName = request.accountHolderName;
        }
        if (request.accountAlias !== undefined) {
            account.accountAlias = request.accountAlias;
        }
        if (request.currency !== undefined) {
            account.currency = request.currency;
        }
        if (request.status !== undefined) {
            account.status = request.status as AccountStatus;
        }

        return await account.save()
    }
}
