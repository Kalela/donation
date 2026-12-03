import { Entity, PrimaryGeneratedColumn, Column, BaseEntity, Generated } from "typeorm"

@Entity()
export class Payment extends BaseEntity {
    @PrimaryGeneratedColumn()
    id: number

    @Column("uuid")
    @Generated("uuid")
    internal_ref: string

    @Column({ type: "varchar", nullable: true })
    external_ref: string | null

    @Column("uuid")
    donation_internal_ref: string

    @Column("uuid")
    ordering_party_account_internal_ref: string

    @Column("uuid")
    counter_party_account_internal_ref: string

    @Column("varchar")
    amount: string

    @Column({ type: "varchar", length: 3 })
    currency: string
}
