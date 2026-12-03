import { AuditingAction, AuditingEntity, AuditingEntityDefaultColumns } from "typeorm-auditing";
import { User } from "../user";

@AuditingEntity(User)
export class UserAudit extends User implements AuditingEntityDefaultColumns {
    readonly _seq: number;
    readonly _action: AuditingAction;
    readonly _modifiedAt: Date;
}
