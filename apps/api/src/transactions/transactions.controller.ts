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
  @ApiOperation({ summary: 'Create a transaction. New transactions always start with PENDING status.' })
  @ApiHeader({
    name: 'Idempotency-Key',
    required: false,
    description: `Optional, 1 to ${MAX_IDEMPOTENCY_KEY_LENGTH} characters. Reusing a key with the same content returns the existing transaction with status 200.`,
  })
  @ApiCreatedResponse({ type: TransactionResponseDto, description: 'Transaction created; the Location header is set.' })
  @ApiOkResponse({ type: TransactionResponseDto, description: 'Existing transaction returned for an idempotent retry.' })
  @ApiUnprocessableEntityResponse({ type: ApiErrorDto, description: 'IDEMPOTENCY_KEY_REUSED: the key was already used with different content.' })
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
  @ApiOperation({ summary: 'List transactions with pagination, filters, and search.' })
  @ApiOkResponse({ type: TransactionPageDto })
  async list(@Query() query: ListTransactionsDto): Promise<TransactionPageDto> {
    const { data, meta } = await this.service.list(query);
    return { data: data.map((transaction) => TransactionResponseDto.fromEntity(transaction)), meta };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a transaction and its status history.' })
  @ApiOkResponse({ type: TransactionResponseDto })
  @ApiNotFoundResponse({ type: ApiErrorDto, description: 'NOT_FOUND' })
  async findOne(@Param('id', ParseUUIDPipe) id: string): Promise<TransactionResponseDto> {
    return TransactionResponseDto.fromEntity(await this.service.findOne(id), true);
  }

  @Post(':id/approve')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Approve a pending transaction.' })
  @ApiOkResponse({ type: TransactionResponseDto })
  @ApiNotFoundResponse({ type: ApiErrorDto, description: 'NOT_FOUND' })
  @ApiConflictResponse({ type: ApiErrorDto, description: 'INVALID_STATUS_TRANSITION with details.currentStatus.' })
  async approve(@Param('id', ParseUUIDPipe) id: string): Promise<TransactionResponseDto> {
    return TransactionResponseDto.fromEntity(await this.service.decide(id, TransactionStatus.APPROVED), true);
  }

  @Post(':id/reject')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reject a pending transaction. A reason is required.' })
  @ApiOkResponse({ type: TransactionResponseDto })
  @ApiNotFoundResponse({ type: ApiErrorDto, description: 'NOT_FOUND' })
  @ApiConflictResponse({ type: ApiErrorDto, description: 'INVALID_STATUS_TRANSITION with details.currentStatus.' })
  async reject(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RejectTransactionDto,
  ): Promise<TransactionResponseDto> {
    return TransactionResponseDto.fromEntity(await this.service.decide(id, TransactionStatus.REJECTED, dto.reason), true);
  }
}
