import { Entity, PrimaryGeneratedColumn, Column, Generated } from "typeorm"
import { AuditableEntity } from "../../common/data/auditable-entity"

@Entity()
export class Payment extends AuditableEntity {
    @PrimaryGeneratedColumn()
    id: number

    @Column({type: "uuid", name: "internal_ref"})
    @Generated("uuid")
    internalRef: string

    @Column({ type: "varchar", name: "external_ref", nullable: true })
    externalRef: string | null

    @Column({type: "uuid", name: "donation_internal_ref"})
    donationInternalRef: string

    @Column({type: "uuid", name: "ordering_party_account_internal_ref"})
    orderingPartyAccountInternalRef: string

    @Column({type: "uuid", name: "counter_party_account_internal_ref"})
    counterPartyAccountInternalRef: string

    // Stored as numeric(23,8) for exact monetary arithmetic; typed as string because
    // the pg driver returns numeric columns as strings to avoid float precision loss.
    @Column({ type: "numeric", precision: 23, scale: 8 })
    amount: string

    @Column({ type: "varchar", length: 3 })
    currency: string
}
