import { Inject, Injectable, NotFoundException } from '@nestjs/common'
import { randomBytes } from 'crypto'
import { Redis } from 'ioredis'
import { FEED_SET_SIZE } from '../../../common/constants'
import { REDIS_CLIENT } from '../../redis/redis.module'
import { FeedSetItemResponseDto, FeedSetResponseDto } from '../dto/feed-set-response.dto'
import { TireTypesService } from './tire-types.service'

export const FEED_SESSION_TTL_SEC = 24 * 60 * 60

const listKey = (feedSessionId: string) => `feed_set:${feedSessionId}`
const roundKey = (feedSessionId: string) => `feed_set:${feedSessionId}:round`

@Injectable()
export class FeedSetService {
	constructor(
		@Inject(REDIS_CLIENT) private readonly redis: Redis,
		private readonly tireTypesService: TireTypesService,
	) {}

	newSessionId(): string {
		return randomBytes(16).toString('hex')
	}

	async create(feedSessionId: string): Promise<FeedSetResponseDto> {
		const key = listKey(feedSessionId)
		const previousIds = (await this.redis.lrange(key, 0, -1)).map(Number)
		let ids = await this.tireTypesService.findRandomPublishedIds(FEED_SET_SIZE, previousIds)
		if (!ids.length) ids = await this.tireTypesService.findRandomPublishedIds(FEED_SET_SIZE, [])
		if (!ids.length) throw new NotFoundException('Опубликованных услуг пока нет')

		const multi = this.redis
			.multi()
			.del(key)
			.rpush(key, ...ids)
			.expire(key, FEED_SESSION_TTL_SEC)
		multi.incr(roundKey(feedSessionId)).expire(roundKey(feedSessionId), FEED_SESSION_TTL_SEC)
		const results = await multi.exec()
		const round = Number(results?.[3]?.[1] ?? 1)

		return { round, size: ids.length }
	}

	async getItem(feedSessionId: string, position: number, userId: number | null): Promise<FeedSetItemResponseDto> {
		const key = listKey(feedSessionId)
		if ((await this.redis.llen(key)) === 0) await this.create(feedSessionId)

		const [size, round, rawId] = await Promise.all([
			this.redis.llen(key),
			this.redis.get(roundKey(feedSessionId)),
			this.redis.lindex(key, position - 1),
		])
		if (rawId === null) throw new NotFoundException(`В наборе ленты нет карточки №${position} (всего ${size})`)

		const item = await this.tireTypesService.findPublishedById(Number(rawId), userId)
		if (!item) throw new NotFoundException(`Карточка №${position} больше не опубликована`)

		return { position, size, round: Number(round ?? 1), item }
	}
}
