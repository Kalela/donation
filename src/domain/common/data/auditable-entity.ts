import { BaseEntity, Column, CreateDateColumn, UpdateDateColumn } from "typeorm"

/**
 * Base class for audited entities. Carries the "who/when" columns shared by
 * every table under the auditing system:
 *   - createdAt / updatedAt are managed by TypeORM on insert/update.
 *   - createdBy / modifiedBy are stamped manually by the services from the
 *     authenticated user's internalRef; they are null when no actor is known
 *     (e.g. public self-registration).
 */
export abstract class AuditableEntity extends BaseEntity {
    @CreateDateColumn({ type: "timestamp", name: "created_at" })
    createdAt: Date

    @UpdateDateColumn({ type: "timestamp", name: "updated_at" })
    updatedAt: Date

    @Column({ type: "uuid", name: "created_by", nullable: true })
    createdBy: string | null

    @Column({ type: "uuid", name: "modified_by", nullable: true })
    modifiedBy: string | null
}
