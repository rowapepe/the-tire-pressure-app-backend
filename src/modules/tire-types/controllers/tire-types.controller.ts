import {
	Body,
	Controller,
	Delete,
	Get,
	HttpCode,
	Param,
	ParseIntPipe,
	Post,
	Put,
	Query,
	Req,
	Res,
	UploadedFiles,
	UseGuards,
	UseInterceptors,
} from '@nestjs/common'
import { FileFieldsInterceptor } from '@nestjs/platform-express'
import {
	ApiBody,
	ApiConflictResponse,
	ApiConsumes,
	ApiCreatedResponse,
	ApiCookieAuth,
	ApiNotFoundResponse,
	ApiOkResponse,
	ApiOperation,
	ApiParam,
	ApiTags,
	ApiUnauthorizedResponse,
} from '@nestjs/swagger'
import type { Request, Response } from 'express'
import { memoryStorage } from 'multer'
import { type AuthUser, CurrentUser, FEED_SESSION_COOKIE } from '../../../common/auth-user'
import { OptionalIdPipe } from '../../../common/optional-id.pipe'
import { OptionalSessionGuard, SessionGuard } from '../../session/session.guard'
import { CreateTireTypeDto } from '../dto/create-tire-type.dto'
import { FeedQueryDto } from '../dto/feed-query.dto'
import { FeedSetItemResponseDto, FeedSetResponseDto } from '../dto/feed-set-response.dto'
import { LikeResponseDto } from '../dto/like-response.dto'
import { LikeTireTypeDto } from '../dto/like-tire-type.dto'
import { PublishTireTypeDto } from '../dto/publish-tire-type.dto'
import { TireTypeFiltersDto } from '../dto/tire-type-filters.dto'
import { TireTypePageResponseDto } from '../dto/tire-type-page-response.dto'
import { TireTypeResponseDto } from '../dto/tire-type-response.dto'
import { FEED_SESSION_TTL_SEC, FeedSetService } from '../services/feed-set.service'
import { type TireTypeFiles, TireTypesService } from '../services/tire-types.service'

@ApiTags('tire_types')
@Controller('tire_types')
export class TireTypesController {
	constructor(
		private readonly tireTypesService: TireTypesService,
		private readonly feedSetService: FeedSetService,
	) {}

	private feedSessionId(req: Request, res: Response): string {
		const existing = req.cookies?.[FEED_SESSION_COOKIE] as string | undefined
		if (existing && /^[0-9a-f]{32}$/.test(existing)) return existing

		const created = this.feedSetService.newSessionId()
		res.cookie(FEED_SESSION_COOKIE, created, {
			httpOnly: true,
			sameSite: 'lax',
			secure: process.env.NODE_ENV === 'production',
			maxAge: FEED_SESSION_TTL_SEC * 1000,
		})
		return created
	}

	@Get()
	@UseGuards(OptionalSessionGuard)
	@ApiOperation({
		summary: 'Список услуг с фильтром и пагинацией',
		description:
			'Публичный метод. Возвращает страницу опубликованных услуг (page — номер страницы с 1, limit — размер, не более 100, по умолчанию 10), фильтр по радиусу. В ответе total — общее количество подходящих услуг. С кукой дополнительно заполняет isLiked и isOwner.',
	})
	@ApiOkResponse({ type: TireTypePageResponseDto })
	async getAllTireTypes(@Query() filters: TireTypeFiltersDto, @CurrentUser() user?: AuthUser): Promise<TireTypePageResponseDto> {
		return this.tireTypesService.findAll(filters, user?.id ?? null)
	}

	@Post('feed_set')
	@HttpCode(200)
	@UseGuards(OptionalSessionGuard)
	@ApiOperation({
		summary: 'Сформировать набор ленты в Redis',
		description:
			'Публичный метод, вызывается при загрузке приложения и после просмотра всего набора. Для гостевой сессии (кука feedSessionId, создаётся автоматически) в Redis сохраняется случайный набор из 100 неповторяющихся опубликованных услуг с порядковыми номерами. Новый набор не содержит карточек предыдущего.',
	})
	@ApiOkResponse({ type: FeedSetResponseDto })
	@ApiNotFoundResponse({ description: 'Опубликованных услуг нет' })
	async createFeedSet(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<FeedSetResponseDto> {
		return this.feedSetService.create(this.feedSessionId(req, res))
	}

	@Get('feed_set/:position')
	@UseGuards(OptionalSessionGuard)
	@ApiOperation({
		summary: 'Карточка набора ленты по порядковому номеру',
		description:
			'Публичный метод. Возвращает карточку с номером position (1…100) из набора ленты гостевой сессии в Redis. Если набора нет, он формируется. С кукой авторизации заполняет isLiked и isOwner.',
	})
	@ApiParam({ name: 'position', type: Number, description: 'Порядковый номер карточки в наборе, с 1' })
	@ApiOkResponse({ type: FeedSetItemResponseDto })
	@ApiNotFoundResponse({ description: 'Нет карточки с таким номером или она больше не опубликована' })
	async getFeedSetItem(
		@Param('position', ParseIntPipe) position: number,
		@Req() req: Request,
		@Res({ passthrough: true }) res: Response,
		@CurrentUser() user?: AuthUser,
	): Promise<FeedSetItemResponseDto> {
		return this.feedSetService.getItem(this.feedSessionId(req, res), Math.max(1, position), user?.id ?? null)
	}

	@Get(['feed', 'feed/:id'])
	@UseGuards(OptionalSessionGuard)
	@ApiOperation({
		summary: 'Лента услуг',
		description:
			'Публичный метод. Без `id` возвращает первую опубликованную услугу. С `id` возвращает эту услугу, а при `next=true` следующую за ней, после последней — первую.',
	})
	@ApiParam({
		name: 'id',
		type: Number,
		required: false,
		description: 'ID услуги. Можно не указывать: вернётся первая опубликованная услуга',
	})
	@ApiOkResponse({ type: TireTypeResponseDto })
	@ApiNotFoundResponse({ description: 'Услуга не найдена или опубликованных услуг нет' })
	async getFeedItem(
		@Param('id', OptionalIdPipe) id: number | undefined,
		@Query() query: FeedQueryDto,
		@CurrentUser() user?: AuthUser,
	): Promise<TireTypeResponseDto> {
		return this.tireTypesService.findFeedItem(id, query.next ?? false, user?.id ?? null)
	}

	@Get('draft')
	@UseGuards(SessionGuard)
	@ApiCookieAuth()
	@ApiOperation({ summary: 'Черновик текущего пользователя', description: 'Только для авторизованного создателя.' })
	@ApiOkResponse({ type: TireTypeResponseDto })
	@ApiUnauthorizedResponse({ description: 'Нет действующей сессии' })
	@ApiNotFoundResponse({ description: 'Черновик не найден' })
	async getDraft(@CurrentUser() user: AuthUser): Promise<TireTypeResponseDto> {
		return this.tireTypesService.findDraft(user.id)
	}

	@Post()
	@UseGuards(SessionGuard)
	@UseInterceptors(
		FileFieldsInterceptor(
			[
				{ name: 'image', maxCount: 1 },
				{ name: 'video', maxCount: 1 },
			],
			{ storage: memoryStorage(), limits: { fileSize: 50 * 1024 * 1024 } },
		),
	)
	@ApiCookieAuth()
	@ApiConsumes('multipart/form-data')
	@ApiBody({
		schema: {
			type: 'object',
			required: ['title', 'image', 'video'],
			properties: {
				title: { type: 'string', maxLength: 100, example: 'Летние шины R17' },
				image: { type: 'string', format: 'binary', description: 'jpeg, png, webp или gif, до 5 МБ' },
				video: { type: 'string', format: 'binary', description: 'mp4, mov или webm, до 50 МБ' },
			},
		},
	})
	@ApiOperation({
		summary: 'Создание услуги-черновика',
		description:
			'Только для авторизованного создателя. Автор (creatorId) подставляется из сессии. У пользователя может быть один черновик.',
	})
	@ApiCreatedResponse({ type: TireTypeResponseDto })
	@ApiUnauthorizedResponse({ description: 'Нет действующей сессии' })
	@ApiConflictResponse({ description: 'У пользователя уже есть черновик' })
	async createTireType(
		@Body() createTireTypeDto: CreateTireTypeDto,
		@UploadedFiles() files: TireTypeFiles,
		@CurrentUser() user: AuthUser,
	): Promise<TireTypeResponseDto> {
		return this.tireTypesService.create(createTireTypeDto, files, user.id)
	}

	@Put(':id/publish')
	@UseGuards(SessionGuard)
	@ApiCookieAuth()
	@ApiOperation({
		summary: 'Публикация услуги',
		description: 'Только для создателя услуги: заполняет описание, давление и радиус и переводит черновик в published.',
	})
	@ApiOkResponse({ type: TireTypeResponseDto })
	@ApiUnauthorizedResponse({ description: 'Нет действующей сессии' })
	@ApiNotFoundResponse({ description: 'Услуга не найдена или принадлежит другому пользователю' })
	@ApiConflictResponse({ description: 'Опубликовать можно только черновик' })
	async publishTireType(
		@Param('id', ParseIntPipe) id: number,
		@Body() publishTireTypeDto: PublishTireTypeDto,
		@CurrentUser() user: AuthUser,
	): Promise<TireTypeResponseDto> {
		return this.tireTypesService.publish(id, publishTireTypeDto, user.id)
	}

	@Delete(':id')
	@UseGuards(SessionGuard)
	@ApiCookieAuth()
	@ApiOperation({ summary: 'Удаление услуги', description: 'Только для создателя услуги. Услуга помечается как deleted.' })
	@ApiOkResponse({ description: 'Услуга удалена' })
	@ApiUnauthorizedResponse({ description: 'Нет действующей сессии' })
	@ApiNotFoundResponse({ description: 'Услуга не найдена или принадлежит другому пользователю' })
	async deleteTireType(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
		await this.tireTypesService.remove(id, user.id)
		return {
			message: `Услуга с ID ${id} успешно удалена`,
			status: 'success',
			timestamp: new Date().toISOString(),
		}
	}

	@Post(':id/like')
	@HttpCode(200)
	@UseGuards(SessionGuard)
	@ApiCookieAuth()
	@ApiOperation({
		summary: 'Поставить или снять лайк',
		description: 'Только для авторизованного пользователя. like=1 ставит, like=0 снимает.',
	})
	@ApiOkResponse({ type: LikeResponseDto })
	@ApiUnauthorizedResponse({ description: 'Нет действующей сессии' })
	@ApiNotFoundResponse({ description: 'Услуга не найдена' })
	async setLike(
		@Param('id', ParseIntPipe) id: number,
		@Body() likeTireTypeDto: LikeTireTypeDto,
		@CurrentUser() user: AuthUser,
	): Promise<LikeResponseDto> {
		return this.tireTypesService.setLike(id, likeTireTypeDto, user.id)
	}
}
