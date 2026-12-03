import { AuditingAction, AuditingEntity, AuditingEntityDefaultColumns } from "typeorm-auditing";
import { Charity } from "../charity";

@AuditingEntity(Charity)
export class CharityAudit extends Charity implements AuditingEntityDefaultColumns {
    readonly _seq: number;
    readonly _action: AuditingAction;
    readonly _modifiedAt: Date;
}
