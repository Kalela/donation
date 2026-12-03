import { BaseEntity, Column, Entity, Generated, ManyToOne, OneToOne, PrimaryGeneratedColumn } from "typeorm"
import { User } from "./user";
import { UserRole } from "./user_role";

@Entity()
export class Role extends BaseEntity {
    @PrimaryGeneratedColumn()
    id: number

    @Column("uuid")
    @Generated("uuid")
    internal_ref: string

    @Column({type: "varchar", length: 100})
    name: string

    @Column({type: "varchar", length: 100})
    value: string

    @OneToOne(() => UserRole, (userRole) => userRole.role_internal_ref)
    userRole: UserRole
}