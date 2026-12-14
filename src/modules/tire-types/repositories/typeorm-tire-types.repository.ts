import { Injectable } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Not, Repository } from 'typeorm'
import { TireTypes } from '../../../entities/tire-type.entity'

@Injectable()
export class TypeORMTireTypesRepository {
	constructor(
		@InjectRepository(TireTypes)
		private readonly repository: Repository<TireTypes>,
	) {}

	private baseQuery(userId: number | null) {
		const query = this.repository.createQueryBuilder('t').loadRelationIdAndMap('t.likeIds', 't.likes')
		if (userId === null) return query
		return query.leftJoinAndMapOne('t.myLike', 't.likes', 'myLike', 'myLike.userId = :userId', { userId })
	}

	async findPublishedPage(
		userId: number | null,
		radiusMin: number,
		radiusMax: number,
		limit: number,
		offset: number,
	): Promise<{ items: TireTypes[]; total: number }> {
		const filtered = () =>
			this.repository
				.createQueryBuilder('t')
				.where('t.status = :status', { status: 'published' })
				.andWhere('t.radius BETWEEN :radiusMin AND :radiusMax', { radiusMin, radiusMax })

		const total = await filtered().getCount()
		const pageIds: Array<{ id: number }> = await filtered()
			.select('t.id', 'id')
			.orderBy('t.id', 'ASC')
			.offset(offset)
			.limit(limit)
			.getRawMany()
		if (!pageIds.length) return { items: [], total }

		const items = await this.baseQuery(userId)
			.where('t.id IN (:...ids)', { ids: pageIds.map((row) => row.id) })
			.orderBy('t.id', 'ASC')
			.getMany()
		return { items, total }
	}

	async findRandomPublishedIds(count: number, excludeIds: number[]): Promise<number[]> {
		const query = this.repository
			.createQueryBuilder('t')
			.select('t.id', 'id')
			.where('t.status = :status', { status: 'published' })
			.orderBy('random()')
			.limit(count)
		if (excludeIds.length) query.andWhere('t.id NOT IN (:...excludeIds)', { excludeIds })
		const rows: Array<{ id: number }> = await query.getRawMany()
		return rows.map((row) => row.id)
	}

	async findPublishedById(id: number, userId: number | null): Promise<TireTypes | null> {
		return await this.baseQuery(userId).where('t.id = :id AND t.status = :status', { id, status: 'published' }).getOne()
	}

	async findFirstPublished(userId: number | null): Promise<TireTypes | null> {
		return await this.baseQuery(userId).where('t.status = :status', { status: 'published' }).orderBy('t.id', 'ASC').getOne()
	}

	async findNextPublished(id: number, userId: number | null): Promise<TireTypes | null> {
		return await this.baseQuery(userId)
			.where('t.status = :status AND t.id > :id', { status: 'published', id })
			.orderBy('t.id', 'ASC')
			.getOne()
	}

	async findDraft(userId: number): Promise<TireTypes | null> {
		return await this.baseQuery(userId).where('t.creatorId = :userId AND t.status = :status', { userId, status: 'draft' }).getOne()
	}

	async findOwnedNotDeleted(id: number, userId: number): Promise<TireTypes | null> {
		return await this.repository.findOne({ where: { id, creatorId: userId, status: Not('deleted') } })
	}

	async create(data: Partial<TireTypes>): Promise<TireTypes> {
		const tireType = this.repository.create(data)
		return await this.repository.save(tireType)
	}

	async save(tireType: TireTypes): Promise<TireTypes> {
		return await this.repository.save(tireType)
	}

	async markDeleted(id: number): Promise<void> {
		await this.repository.update({ id }, { status: 'deleted' })
	}
}
