import { BaseEntity, Column, Entity, Generated, ManyToOne, OneToOne, PrimaryGeneratedColumn } from "typeorm"
import { User } from "./user";
import { UserRole } from "./user_role";

@Entity()
export class Role extends BaseEntity {
    @PrimaryGeneratedColumn()
    id: number

    @Column({type: "uuid", name: "internal_ref"})
    @Generated("uuid")
    internalRef: string

    @Column({type: "varchar", length: 100})
    name: string

    @Column({type: "varchar", length: 100})
    value: string

    @OneToOne(() => UserRole, (userRole) => userRole.roleInternalRef)
    userRole: UserRole
}