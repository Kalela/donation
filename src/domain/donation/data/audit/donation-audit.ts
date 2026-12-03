import { AuditingAction, AuditingEntity, AuditingEntityDefaultColumns } from "typeorm-auditing";
import { Donation } from "../donation";

@AuditingEntity(Donation)
export class DonationAudit extends Donation implements AuditingEntityDefaultColumns {
    readonly _seq: number;
    readonly _action: AuditingAction;
    readonly _modifiedAt: Date;
}
