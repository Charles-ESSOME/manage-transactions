import { Body, Controller, Get, Headers, Param, ParseUUIDPipe, Post, Query, Res } from '@nestjs/common';
import { ApiCreatedResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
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
  @ApiCreatedResponse({ type: TransactionResponseDto })
  async create(@Body() dto: CreateTransactionDto, @Res({ passthrough: true }) response: Response): Promise<TransactionResponseDto> {
    const transaction = await this.service.create(dto);
    response.location(`/api/v1/transactions/${transaction.id}`);
    return TransactionResponseDto.fromEntity(transaction);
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
  @ApiOkResponse({ type: TransactionResponseDto })
  async approve(@Param('id', new ParseUUIDPipe()) id: string): Promise<TransactionResponseDto> {
    return TransactionResponseDto.fromEntity(
      await this.service.decide(id, TransactionStatus.APPROVED), true,
    );
  }

  @Post(':id/reject')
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
