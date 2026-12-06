import { Column, Entity, Generated, PrimaryGeneratedColumn } from "typeorm"
import { AuditableEntity } from "../../common/data/auditable-entity"

@Entity()
export class Charity extends AuditableEntity {
    @PrimaryGeneratedColumn()
    id: number

    @Column("uuid")
    @Generated("uuid")
    internal_ref: string

    @Column({type: "varchar", length: 100})
    name: string

    @Column({type: "varchar", length: 50})
    type: string
}
