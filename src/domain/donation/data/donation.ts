import { Entity, PrimaryGeneratedColumn, Column, Generated } from "typeorm"
import { AuditableEntity } from "../../common/data/auditable-entity";
import { DonationStatus } from "./enums";

@Entity()
export class Donation extends AuditableEntity {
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
