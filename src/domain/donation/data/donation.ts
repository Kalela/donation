import { Entity, PrimaryGeneratedColumn, Column, BaseEntity, Generated } from "typeorm"
import { DonationStatus } from "./enums";

@Entity()
export class Donation extends BaseEntity {
    @PrimaryGeneratedColumn()
    id: number

    @Column("uuid")
    @Generated("uuid")
    internal_ref: string

    @Column("varchar")
    amount: string

    @Column({ type: "varchar", length: 3 })
    currency: string

    @Column({ type: "varchar", length: 20, default: DonationStatus.created })
    status: DonationStatus
}
