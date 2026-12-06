import { Entity, PrimaryGeneratedColumn, Column, OneToOne, JoinColumn, OneToMany, Generated } from "typeorm"
import { AuditableEntity } from "../../common/data/auditable-entity";
import { UserRole } from "./user_role";
import bcrypt from "bcryptjs";

@Entity()
export class User extends AuditableEntity {
    @PrimaryGeneratedColumn()
    id: number

    @Column({type: "uuid", name: "internal_ref"})
    @Generated("uuid")
    internalRef: string

    @Column({type: "varchar", length: 100})
    firstName: string

    @Column({type: "varchar", length: 100})
    lastName: string

    @Column({type: "varchar", length: 100})
    email: string

    @Column({type: "varchar", length: 255})
    password: string

    @OneToMany(() => UserRole, (userRole) => userRole.userInternalRef)
    @JoinColumn()
    userRoles: UserRole[]

    async isValidPassword(password: string) {
        return await bcrypt.compare(password, this.password);
    };
}