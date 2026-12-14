import { Global, Inject, Module, OnModuleDestroy } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { Redis } from 'ioredis'

export const REDIS_CLIENT = Symbol('REDIS_CLIENT')

@Global()
@Module({
	providers: [
		{
			provide: REDIS_CLIENT,
			inject: [ConfigService],
			useFactory: (config: ConfigService) => {
				const redis = new Redis({
					host: config.get<string>('REDIS_HOST', 'localhost'),
					port: config.get<number>('REDIS_PORT', 6379),
				})
				redis.on('error', (error) => console.error('Redis error:', error.message))
				return redis
			},
		},
	],
	exports: [REDIS_CLIENT],
})
export class RedisModule implements OnModuleDestroy {
	constructor(@Inject(REDIS_CLIENT) private readonly redis: Redis) {}

	async onModuleDestroy() {
		await this.redis.quit()
	}
}
