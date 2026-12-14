import { TireTypeResponseDto } from './tire-type-response.dto'

export class FeedSetResponseDto {
	round: number
	size: number
}

export class FeedSetItemResponseDto {
	position: number
	size: number
	round: number
	item: TireTypeResponseDto
}
