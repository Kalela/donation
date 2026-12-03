import { BaseEntity, Column, CreateDateColumn, UpdateDateColumn } from "typeorm"

/**
 * Base class for audited entities. Carries the "who/when" columns shared by
 * every table under the auditing system:
 *   - created_at / updated_at are managed by TypeORM on insert/update.
 *   - created_by / modified_by are stamped manually by the services from the
 *     authenticated user's internal_ref; they are null when no actor is known
 *     (e.g. public self-registration).
 */
export abstract class AuditableEntity extends BaseEntity {
    @CreateDateColumn({ type: "timestamp" })
    created_at: Date

    @UpdateDateColumn({ type: "timestamp" })
    updated_at: Date

    @Column({ type: "uuid", nullable: true })
    created_by: string | null

    @Column({ type: "uuid", nullable: true })
    modified_by: string | null
}
