import { Column, Entity, Generated, PrimaryGeneratedColumn } from "typeorm"
import { AuditableEntity } from "../../common/data/auditable-entity"
import { AccountStatus } from "./enums"

@Entity()
export class Account extends AuditableEntity {
    @PrimaryGeneratedColumn()
    id: number

    @Column("uuid")
    @Generated("uuid")
    internal_ref: string

    @Column({type: "uuid", nullable: true})
    user_internal_ref: string | null

    @Column({type: "uuid", nullable: true})
    charity_internal_ref: string | null

    @Column({type: "varchar", length: 100})
    account_number: string

    @Column({type: "varchar", length: 100})
    account_holder_name: string

    @Column({type: "varchar", length: 100})
    account_alias: string

    @Column({type: "varchar", length: 3})
    currency: string

    @Column({type: "varchar", length: 20, default: AccountStatus.created})
    status: AccountStatus
}
