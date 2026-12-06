import { Column, Entity, Generated, PrimaryGeneratedColumn } from "typeorm"
import { AuditableEntity } from "../../common/data/auditable-entity"
import { AccountStatus } from "./enums"

@Entity()
export class Account extends AuditableEntity {
    @PrimaryGeneratedColumn()
    id: number

    @Column({type: "uuid", name: "internal_ref"})
    @Generated("uuid")
    internalRef: string

    @Column({type: "uuid", name: "user_internal_ref", nullable: true})
    userInternalRef: string | null

    @Column({type: "uuid", name: "charity_internal_ref", nullable: true})
    charityInternalRef: string | null

    @Column({type: "varchar", name: "account_number", length: 100})
    accountNumber: string

    @Column({type: "varchar", name: "account_holder_name", length: 100})
    accountHolderName: string

    @Column({type: "varchar", name: "account_alias", length: 100})
    accountAlias: string

    @Column({type: "varchar", length: 3})
    currency: string

    @Column({type: "varchar", length: 20, default: AccountStatus.created})
    status: AccountStatus
}
