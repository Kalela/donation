import { Request, Response } from "express";
import { Decimal } from "decimal.js";
import DonationRequest from "../../../routes/donation/models/donation-request";
import CharityDonationShare from "../../../routes/donation/models/charity-donation-share";
import { Account } from "../../ledger/data/account";
import { AccountStatus } from "../../ledger/data/enums";
import { Donation } from "../data/donation";
import { DonationStatus } from "../data/enums";
import { Payment } from "../../payment/data/payment";
import ValidationError from "../../auth/error/validation-error";
import PlatformError from "../../auth/error/platform-error";

export default class DonationService {
    url = '/'
    createDonation = async (req: Request, res: Response) => {
        try {
            const request = req.body as DonationRequest
            const donorRef = this.resolveDonorRef(req)
            this.validateFields(request)
            this.validatePercentages(request.split)

            const orderingAccount = await this.resolveDonorAccount(donorRef, request.accountInternalRef)
            const charityAccounts = await this.resolveCharityAccounts(request.split)

            const donation = await this.createDonationRecord(request, donorRef)
            const payments = await this.createPayments(request, donation, orderingAccount, charityAccounts, donorRef)

            donation.status = DonationStatus.executing
            donation.modified_by = donorRef
            await donation.save()

            return res.status(201).json({
                message: 'Donation created successfully!',
                donation: {
                    internal_ref: donation.internal_ref,
                    amount: donation.amount,
                    currency: donation.currency,
                    status: donation.status,
                    payments: payments.map((payment) => ({
                        internal_ref: payment.internal_ref,
                        counter_party_account_internal_ref: payment.counter_party_account_internal_ref,
                        amount: payment.amount,
                        currency: payment.currency,
                    })),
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

    private resolveDonorRef(req: Request): string {
        const donorRef = req.user?.internal_ref;
        if (!donorRef) {
            throw new ValidationError('Authentication required', 401)
        }

        return donorRef;
    }

    private validateFields(request: DonationRequest): void {
        if (!request.amount || request.amount.amount === undefined || request.amount.amount === null) {
            throw new ValidationError('amount is required', 422)
        }

        const amount = this.toDecimal(request.amount.amount);
        if (amount === null || amount.lessThanOrEqualTo(0)) {
            throw new ValidationError('amount must be a positive number', 422)
        }

        if (!this.currencyCode(request.amount.currency)) {
            throw new ValidationError('amount currency is required', 422)
        }

        if (!Array.isArray(request.split) || request.split.length === 0) {
            throw new ValidationError('split is required and must contain at least one charity share', 422)
        }

        const invalidShares = request.split.filter((share) =>
            !share
            || typeof share.charity_internal_ref !== 'string'
            || share.charity_internal_ref.trim() === ''
            || typeof share.percentage !== 'number'
            || !Number.isFinite(share.percentage)
            || share.percentage <= 0
        );
        if (invalidShares.length > 0) {
            throw new ValidationError('Each split entry must have a positive percentage and a charity_internal_ref', 422)
        }
    }

    private validatePercentages(split: CharityDonationShare[]): void {
        const total = split.reduce((sum, share) => sum.plus(share.percentage), new Decimal(0));
        if (!total.equals(100)) {
            throw new ValidationError(`Split percentages must add up to 100 but add up to ${total.toString()}`, 422)
        }
    }

    private async resolveDonorAccount(donorRef: string, accountInternalRef?: string): Promise<Account> {
        if (accountInternalRef) {
            const account = await Account.findOneBy({ internal_ref: accountInternalRef });
            if (!account) {
                throw new ValidationError('Account does not exist', 404)
            }
            if (account.user_internal_ref !== donorRef) {
                throw new ValidationError('Account does not belong to the donor', 403)
            }

            return account;
        }

        const defaultAccount = await Account.findOneBy({ user_internal_ref: donorRef, status: AccountStatus.active });
        if (!defaultAccount) {
            throw new ValidationError('Donor has no default account', 404)
        }

        return defaultAccount;
    }

    private async resolveCharityAccounts(split: CharityDonationShare[]): Promise<Map<string, Account>> {
        const accounts = new Map<string, Account>();
        for (const share of split) {
            if (accounts.has(share.charity_internal_ref)) {
                continue;
            }

            const account = await Account.findOneBy({
                charity_internal_ref: share.charity_internal_ref,
                status: AccountStatus.active,
            });
            if (!account) {
                throw new ValidationError(`Charity ${share.charity_internal_ref} has no default account`, 404)
            }

            accounts.set(share.charity_internal_ref, account);
        }

        return accounts;
    }

    private async createDonationRecord(request: DonationRequest, actor: string): Promise<Donation> {
        const donation = Donation.create({
            amount: this.toDecimal(request.amount.amount)!.toString(),
            currency: this.currencyCode(request.amount.currency),
            status: DonationStatus.created,
            created_by: actor,
            modified_by: actor,
        });

        return await donation.save()
    }

    private async createPayments(
        request: DonationRequest,
        donation: Donation,
        orderingAccount: Account,
        charityAccounts: Map<string, Account>,
        actor: string,
    ): Promise<Payment[]> {
        const total = this.toDecimal(request.amount.amount)!;
        const currency = this.currencyCode(request.amount.currency);
        const payments: Payment[] = [];

        for (const share of request.split) {
            const counterPartyAccount = charityAccounts.get(share.charity_internal_ref)!;
            const shareAmount = total.times(share.percentage).dividedBy(100);

            const payment = Payment.create({
                external_ref: donation.internal_ref,
                donation_internal_ref: donation.internal_ref,
                ordering_party_account_internal_ref: orderingAccount.internal_ref,
                counter_party_account_internal_ref: counterPartyAccount.internal_ref,
                amount: shareAmount.toString(),
                currency,
                created_by: actor,
                modified_by: actor,
            });

            payments.push(await payment.save())
        }

        return payments;
    }

    private toDecimal(value: unknown): Decimal | null {
        try {
            return new Decimal(value as Decimal.Value);
        } catch {
            return null;
        }
    }

    private currencyCode(currency: DonationRequest['amount']['currency']): string {
        if (currency && typeof currency === 'object' && 'code' in currency) {
            return String((currency as { code: unknown }).code ?? '');
        }

        return currency ? String(currency) : '';
    }
}
