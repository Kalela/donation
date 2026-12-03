import { BaseEntity, Column, Entity, Generated, PrimaryGeneratedColumn } from "typeorm"

@Entity()
export class Charity extends BaseEntity {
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
