import { BadRequestException, Body, Controller, Get, Headers, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post, Query, Res } from '@nestjs/common';
import { ApiCreatedResponse, ApiHeader, ApiOkResponse, ApiTags, ApiUnprocessableEntityResponse } from '@nestjs/swagger';
import type { Response } from 'express';
import { CreateTransactionDto } from './dto/create-transaction.dto';
import { ListTransactionsDto } from './dto/list-transactions.dto';
import { TransactionResponseDto } from './dto/transaction-response.dto';
import { TransactionsService } from './transactions.service';
import { RejectTransactionDto } from './dto/reject-transaction.dto';
import { TransactionStatus } from './transaction.enums';

@ApiTags('transactions')
@Controller('transactions')
export class TransactionsController {
  constructor(private readonly service: TransactionsService) {}

  @Post()
  @ApiHeader({ name: 'Idempotency-Key', required: false, schema: { type: 'string', minLength: 1, maxLength: 128 } })
  @ApiCreatedResponse({ type: TransactionResponseDto })
  @ApiOkResponse({ type: TransactionResponseDto, description: 'Transaction existante retournée pour une clé idempotente.' })
  @ApiUnprocessableEntityResponse({
    description: 'IDEMPOTENCY_KEY_REUSED : la clé a déjà servi avec un contenu différent.',
    schema: {
      example: {
        error: {
          code: 'IDEMPOTENCY_KEY_REUSED',
          message: 'Cette clé d’idempotence a déjà été utilisée pour une autre transaction.',
          details: null,
          requestId: 'request-id',
        },
      },
    },
  })
  async create(
    @Body() dto: CreateTransactionDto,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Res() response: Response,
  ): Promise<void> {
    if (idempotencyKey !== undefined && (idempotencyKey.length < 1 || idempotencyKey.length > 128)) {
      throw new BadRequestException({ message: ['Idempotency-Key must be between 1 and 128 characters'] });
    }

    const result = await this.service.create(dto, idempotencyKey);
    if (result.created) {
      response.location(`/api/v1/transactions/${result.transaction.id}`);
      response.status(HttpStatus.CREATED).json(TransactionResponseDto.fromEntity(result.transaction));
      return;
    }
    response.status(HttpStatus.OK).json(TransactionResponseDto.fromEntity(result.transaction));
  }

  @Get()
  @ApiOkResponse()
  async list(@Query() query: ListTransactionsDto): Promise<{
    data: TransactionResponseDto[];
    meta: { page: number; limit: number; total: number; totalPages: number };
  }> {
    const result = await this.service.list(query);
    return {
      data: result.data.map((transaction) => TransactionResponseDto.fromEntity(transaction)),
      meta: { page: query.page, limit: query.limit, total: result.total,
        totalPages: Math.ceil(result.total / query.limit) },
    };
  }

  @Get(':id')
  @ApiOkResponse({ type: TransactionResponseDto })
  async findOne(@Param('id', new ParseUUIDPipe()) id: string): Promise<TransactionResponseDto> {
    return TransactionResponseDto.fromEntity(await this.service.findOne(id), true);
  }

  @Post(':id/approve')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: TransactionResponseDto })
  async approve(@Param('id', new ParseUUIDPipe()) id: string): Promise<TransactionResponseDto> {
    return TransactionResponseDto.fromEntity(
      await this.service.decide(id, TransactionStatus.APPROVED), true,
    );
  }

  @Post(':id/reject')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: TransactionResponseDto })
  async reject(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: RejectTransactionDto,
  ): Promise<TransactionResponseDto> {
    return TransactionResponseDto.fromEntity(
      await this.service.decide(id, TransactionStatus.REJECTED, dto.reason), true,
    );
  }
}
