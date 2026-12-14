import { Inject, Injectable } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { randomBytes } from 'crypto'
import { Redis } from 'ioredis'
import { AuthUser } from '../../common/auth-user'
import { REDIS_CLIENT } from '../redis/redis.module'

const KEY_PREFIX = 'session:'

@Injectable()
export class SessionService {
	readonly ttlSec: number

	constructor(
		config: ConfigService,
		@Inject(REDIS_CLIENT) private readonly redis: Redis,
	) {
		this.ttlSec = config.get<number>('SESSION_TTL_SEC', 3600)
	}

	async create(user: AuthUser): Promise<string> {
		const sessionId = randomBytes(32).toString('hex')
		await this.redis.set(KEY_PREFIX + sessionId, JSON.stringify(user), 'EX', this.ttlSec)
		return sessionId
	}

	async get(sessionId: string): Promise<AuthUser | null> {
		const raw = await this.redis.get(KEY_PREFIX + sessionId)
		return raw ? (JSON.parse(raw) as AuthUser) : null
	}

	async destroy(sessionId: string): Promise<void> {
		await this.redis.del(KEY_PREFIX + sessionId)
	}
}
