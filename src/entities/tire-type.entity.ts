import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, OneToMany, PrimaryGeneratedColumn } from 'typeorm'
import { TireTypeLike } from './tire-type-like.entity'
import { User } from './user.entity'

export type TireTypeStatus = 'draft' | 'published' | 'deleted'

const numericTransformer = {
	to: (value?: number | null) => value,
	from: (value?: string | null) => (value === null || value === undefined ? null : Number(value)),
}

@Entity('tire_types')
@Index('idx_tire_types_status_radius_id', ['status', 'radius', 'id'])
export class TireTypes {
	@PrimaryGeneratedColumn()
	id: number

	@Column({ type: 'varchar', length: 100 })
	title: string

	@Column({ type: 'varchar', length: 500, nullable: true })
	description: string | null

	@Column({ type: 'varchar', length: 20, default: 'draft' })
	status: TireTypeStatus

	@Column({ name: 'image_url', type: 'varchar', length: 255, nullable: true })
	imageName: string | null

	@Column({ name: 'video_url', type: 'varchar', length: 255, nullable: true })
	videoName: string | null

	@Column({
		name: 'optimal_pressure',
		type: 'numeric',
		precision: 3,
		scale: 1,
		nullable: true,
		transformer: numericTransformer,
	})
	optimalPressure: number | null

	@Column({ type: 'smallint', nullable: true })
	radius: number | null

	@CreateDateColumn({ name: 'created_at', type: 'timestamp' })
	createdAt: Date

	@Column({ name: 'formed_at', type: 'timestamp', nullable: true })
	formedAt: Date | null

	@Column({ name: 'creator_id', type: 'int' })
	creatorId: number

	@ManyToOne(() => User, (user) => user.tireTypes, { onDelete: 'RESTRICT' })
	@JoinColumn({ name: 'creator_id' })
	creator: User

	@OneToMany(() => TireTypeLike, (like) => like.tireType)
	likes: TireTypeLike[]

	likeIds?: number[]

	myLike?: TireTypeLike | null
}
