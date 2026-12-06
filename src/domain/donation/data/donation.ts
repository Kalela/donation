import { Entity, PrimaryGeneratedColumn, Column, Generated } from "typeorm"
import { AuditableEntity } from "../../common/data/auditable-entity";
import { DonationStatus } from "./enums";

@Entity()
export class Donation extends AuditableEntity {
    @PrimaryGeneratedColumn()
    id: number

    @Column({type: "uuid", name: "internal_ref"})
    @Generated("uuid")
    internalRef: string

    // Stored as numeric(23,8) for exact monetary arithmetic; typed as string because
    // the pg driver returns numeric columns as strings to avoid float precision loss.
    @Column({ type: "numeric", precision: 23, scale: 8 })
    amount: string

    @Column({ type: "varchar", length: 3 })
    currency: string

    @Column({ type: "varchar", length: 20, default: DonationStatus.created })
    status: DonationStatus
}
