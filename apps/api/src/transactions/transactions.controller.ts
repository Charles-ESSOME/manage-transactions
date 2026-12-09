import { Body, Controller, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post, Query, Res } from '@nestjs/common';
import {
  ApiBadRequestResponse, ApiConflictResponse, ApiCreatedResponse, ApiHeader, ApiNotFoundResponse,
  ApiOkResponse, ApiOperation, ApiTags, ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { IdempotencyKey, MAX_IDEMPOTENCY_KEY_LENGTH } from '../common/idempotency-key.decorator';
import { CreateTransactionDto } from './dto/create-transaction.dto';
import { ListTransactionsDto } from './dto/list-transactions.dto';
import { ApiErrorDto, TransactionPageDto, TransactionResponseDto } from './dto/transaction-response.dto';
import { RejectTransactionDto } from './dto/reject-transaction.dto';
import { TransactionsService } from './transactions.service';
import { TransactionStatus } from './transaction.enums';

@ApiTags('transactions')
@ApiBadRequestResponse({ type: ApiErrorDto, description: 'VALIDATION_ERROR' })
@Controller('transactions')
export class TransactionsController {
  constructor(private readonly service: TransactionsService) {}

  @Post()
  @ApiOperation({ summary: 'Créer une transaction, toujours au statut PENDING.' })
  @ApiHeader({
    name: 'Idempotency-Key',
    required: false,
    description: `Optionnel, 1 à ${MAX_IDEMPOTENCY_KEY_LENGTH} caractères. Même clé et même contenu renvoient 200 avec la transaction existante.`,
  })
  @ApiCreatedResponse({ type: TransactionResponseDto, description: 'Transaction créée ; en-tête Location renseigné.' })
  @ApiOkResponse({ type: TransactionResponseDto, description: 'Transaction existante renvoyée pour une clé idempotente rejouée.' })
  @ApiUnprocessableEntityResponse({ type: ApiErrorDto, description: 'IDEMPOTENCY_KEY_REUSED : clé déjà utilisée avec un contenu différent.' })
  async create(
    @Body() dto: CreateTransactionDto,
    @IdempotencyKey() idempotencyKey: string | undefined,
    @Res({ passthrough: true }) response: Response,
  ): Promise<TransactionResponseDto> {
    const { transaction, created } = await this.service.create(dto, idempotencyKey);
    if (created) {
      response.status(HttpStatus.CREATED).location(`/api/v1/transactions/${transaction.id}`);
    } else {
      response.status(HttpStatus.OK);
    }
    return TransactionResponseDto.fromEntity(transaction);
  }

  @Get()
  @ApiOperation({ summary: 'Lister les transactions, paginées, filtrées et recherchées.' })
  @ApiOkResponse({ type: TransactionPageDto })
  async list(@Query() query: ListTransactionsDto): Promise<TransactionPageDto> {
    const { data, meta } = await this.service.list(query);
    return { data: data.map((transaction) => TransactionResponseDto.fromEntity(transaction)), meta };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Détail d’une transaction et son historique de statuts.' })
  @ApiOkResponse({ type: TransactionResponseDto })
  @ApiNotFoundResponse({ type: ApiErrorDto, description: 'NOT_FOUND' })
  async findOne(@Param('id', ParseUUIDPipe) id: string): Promise<TransactionResponseDto> {
    return TransactionResponseDto.fromEntity(await this.service.findOne(id), true);
  }

  @Post(':id/approve')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Approuver une transaction en attente.' })
  @ApiOkResponse({ type: TransactionResponseDto })
  @ApiNotFoundResponse({ type: ApiErrorDto, description: 'NOT_FOUND' })
  @ApiConflictResponse({ type: ApiErrorDto, description: 'INVALID_STATUS_TRANSITION, avec details.currentStatus.' })
  async approve(@Param('id', ParseUUIDPipe) id: string): Promise<TransactionResponseDto> {
    return TransactionResponseDto.fromEntity(await this.service.decide(id, TransactionStatus.APPROVED), true);
  }

  @Post(':id/reject')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Rejeter une transaction en attente ; le motif est obligatoire.' })
  @ApiOkResponse({ type: TransactionResponseDto })
  @ApiNotFoundResponse({ type: ApiErrorDto, description: 'NOT_FOUND' })
  @ApiConflictResponse({ type: ApiErrorDto, description: 'INVALID_STATUS_TRANSITION, avec details.currentStatus.' })
  async reject(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RejectTransactionDto,
  ): Promise<TransactionResponseDto> {
    return TransactionResponseDto.fromEntity(await this.service.decide(id, TransactionStatus.REJECTED, dto.reason), true);
  }
}
