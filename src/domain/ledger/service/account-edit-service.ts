import { AccountEditRequest } from "../../../routes/ledger/models/account-edit-request";
import { Request, Response } from "express";
import { Account } from "../data/account";
import { AccountStatus } from "../data/enums";
import ValidationError from "../../auth/error/validation-error";

const EDITABLE_FIELDS = ['account_holder_name', 'account_alias', 'currency', 'status'] as const;

export class AccountEditService {
    url = '/accounts/:internal_ref'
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
            const account = await this.findAccount(req.params.internal_ref);
            const updatedAccount = await this.applyChanges(account, request, req.user?.internal_ref ?? null);

            return res.status(200).json({
                message: 'Account updated successfully!',
                account: {
                    internal_ref: updatedAccount.internal_ref,
                    user_internal_ref: updatedAccount.user_internal_ref,
                    account_number: updatedAccount.account_number,
                    account_holder_name: updatedAccount.account_holder_name,
                    account_alias: updatedAccount.account_alias,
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

    private async findAccount(internal_ref: string): Promise<Account> {
        const account = await Account.findOneBy({ internal_ref });

        if (!account) {
            throw new ValidationError('Account does not exist', 404)
        }

        return account;
    }

    private async applyChanges(account: Account, request: AccountEditRequest, actor: string | null): Promise<Account> {
        account.modified_by = actor;

        if (request.account_holder_name !== undefined) {
            account.account_holder_name = request.account_holder_name;
        }
        if (request.account_alias !== undefined) {
            account.account_alias = request.account_alias;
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
