import { BaseEntity, Column, Entity, ManyToOne, OneToOne, PrimaryGeneratedColumn } from "typeorm"
import { User } from "./user";
import { Role } from "./role";

@Entity()
export class UserRole extends BaseEntity {
    @PrimaryGeneratedColumn()
    id: number

    @Column({type: "uuid", name: "user_internal_ref"})
    userInternalRef: string

    @Column({type: "uuid", name: "role_internal_ref"})
    roleInternalRef: string

    @Column({type: "varchar", length: 20})
    status: string

    @ManyToOne(() => User, (user) => user.internalRef)
    user: User

    @OneToOne(() => Role, (role) => role.internalRef)
    role: Role
}