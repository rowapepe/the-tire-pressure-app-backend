import { TireTypeResponseDto } from './tire-type-response.dto'

export class TireTypePageResponseDto {
	total: number
	page: number
	limit: number
	totalPages: number
	data: TireTypeResponseDto[]
}
