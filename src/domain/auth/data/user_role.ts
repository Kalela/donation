import { BaseEntity, Column, Entity, ManyToOne, OneToOne, PrimaryGeneratedColumn } from "typeorm"
import { User } from "./user";
import { Role } from "./role";

@Entity()
export class UserRole extends BaseEntity {
    @PrimaryGeneratedColumn()
    id: number

    @Column("uuid")
    user_internal_ref: string

    @Column("uuid")
    role_internal_ref: string

    @Column({type: "varchar", length: 20})
    status: string

    @ManyToOne(() => User, (user) => user.internal_ref)
    user: User

    @OneToOne(() => Role, (role) => role.internal_ref)
    role: Role
}