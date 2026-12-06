import { Column, Entity, Generated, PrimaryGeneratedColumn } from "typeorm"
import { AuditableEntity } from "../../common/data/auditable-entity"

@Entity()
export class Charity extends AuditableEntity {
    @PrimaryGeneratedColumn()
    id: number

    @Column({type: "uuid", name: "internal_ref"})
    @Generated("uuid")
    internalRef: string

    @Column({type: "varchar", length: 100})
    name: string

    @Column({type: "varchar", length: 50})
    type: string
}
