import { DataSource } from "typeorm";
import { User } from "../domain/auth/data/user";
import { Role } from "../domain/auth/data/role";
import { UserRole } from "../domain/auth/data/user_role";
import { Account } from "../domain/ledger/data/account";
import { Charity } from "../domain/charity/data/charity";
import { Donation } from "../domain/donation/data/donation";
import { Payment } from "../domain/payment/data/payment";
import { UserAudit } from "../domain/auth/data/audit/user-audit";
import { AccountAudit } from "../domain/ledger/data/audit/account-audit";
import { CharityAudit } from "../domain/charity/data/audit/charity-audit";
import { DonationAudit } from "../domain/donation/data/audit/donation-audit";
import { PaymentAudit } from "../domain/payment/data/audit/payment-audit";
import { AuditingSubscriber } from "typeorm-auditing";

export default new DataSource({
    synchronize: false,
    url: process.env.POSTGRES_URI,
    entities: [
        User, Role, UserRole, Account, Charity, Donation, Payment,
        UserAudit, AccountAudit, CharityAudit, DonationAudit, PaymentAudit,
    ],
    subscribers: [AuditingSubscriber],
    migrations: [__dirname + "/migrations/**/*{.js,.ts}"],
    migrationsRun: true,
    migrationsTableName: "migrations",
    migrationsTransactionMode: "all",
    type: "postgres"
})
