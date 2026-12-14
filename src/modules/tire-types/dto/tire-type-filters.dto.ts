import { Type } from 'class-transformer'
import { IsInt, IsOptional, Max, Min } from 'class-validator'
import { PAGINATION_LIMITS, RADIUS_LIMITS } from '../../../common/constants'

export class TireTypeFiltersDto {
	@IsOptional()
	@Type(() => Number)
	@IsInt()
	@Min(RADIUS_LIMITS.min)
	@Max(RADIUS_LIMITS.max)
	radiusMin?: number

	@IsOptional()
	@Type(() => Number)
	@IsInt()
	@Min(RADIUS_LIMITS.min)
	@Max(RADIUS_LIMITS.max)
	radiusMax?: number

	@IsOptional()
	@Type(() => Number)
	@IsInt()
	@Min(1)
	page?: number

	@IsOptional()
	@Type(() => Number)
	@IsInt()
	@Min(1)
	@Max(PAGINATION_LIMITS.maxLimit)
	limit?: number
}
