import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Patch, Post, Query, Res } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { ApiErrorDto } from '../transactions/dto/transaction-response.dto';
import { BeneficiariesService } from './beneficiaries.service';
import { BeneficiaryPageDto, BeneficiaryResponseDto } from './dto/beneficiary-response.dto';
import { CreateBeneficiaryDto } from './dto/create-beneficiary.dto';
import { ListBeneficiariesDto } from './dto/list-beneficiaries.dto';
import { UpdateBeneficiaryDto } from './dto/update-beneficiary.dto';

@ApiTags('beneficiaries')
@ApiBadRequestResponse({ type: ApiErrorDto, description: 'VALIDATION_ERROR' })
@Controller('beneficiaries')
export class BeneficiariesController {
  constructor(private readonly service: BeneficiariesService) {}

  @Post()
  @ApiOperation({ summary: 'Créer un bénéficiaire.' })
  @ApiCreatedResponse({ type: BeneficiaryResponseDto })
  @ApiConflictResponse({ type: ApiErrorDto, description: 'BENEFICIARY_ALREADY_EXISTS' })
  async create(
    @Body() dto: CreateBeneficiaryDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<BeneficiaryResponseDto> {
    const { beneficiary, transactionsCount } = await this.service.create(dto);
    response.status(HttpStatus.CREATED).location(`/api/v1/beneficiaries/${beneficiary.id}`);
    return BeneficiaryResponseDto.fromEntity(beneficiary, transactionsCount);
  }

  @Get()
  @ApiOperation({ summary: 'Lister les bénéficiaires avec pagination, recherche et filtre par canal.' })
  @ApiOkResponse({ type: BeneficiaryPageDto })
  async list(@Query() query: ListBeneficiariesDto): Promise<BeneficiaryPageDto> {
    const { data, meta } = await this.service.list(query);
    return {
      data: data.map((item) => BeneficiaryResponseDto.fromEntity(item.beneficiary, item.transactionsCount)),
      meta,
    };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Détail d’un bénéficiaire.' })
  @ApiOkResponse({ type: BeneficiaryResponseDto })
  @ApiNotFoundResponse({ type: ApiErrorDto, description: 'NOT_FOUND' })
  async findOne(@Param('id', ParseUUIDPipe) id: string): Promise<BeneficiaryResponseDto> {
    const { beneficiary, transactionsCount } = await this.service.findOne(id);
    return BeneficiaryResponseDto.fromEntity(beneficiary, transactionsCount);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Mettre à jour un bénéficiaire.' })
  @ApiOkResponse({ type: BeneficiaryResponseDto })
  @ApiNotFoundResponse({ type: ApiErrorDto, description: 'NOT_FOUND' })
  @ApiConflictResponse({ type: ApiErrorDto, description: 'BENEFICIARY_ALREADY_EXISTS' })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateBeneficiaryDto,
  ): Promise<BeneficiaryResponseDto> {
    const { beneficiary, transactionsCount } = await this.service.update(id, dto);
    return BeneficiaryResponseDto.fromEntity(beneficiary, transactionsCount);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Supprimer un bénéficiaire s’il n’a aucune transaction rattachée.' })
  @ApiNoContentResponse({ description: 'Bénéficiaire supprimé.' })
  @ApiNotFoundResponse({ type: ApiErrorDto, description: 'NOT_FOUND' })
  @ApiConflictResponse({ type: ApiErrorDto, description: 'BENEFICIARY_IN_USE' })
  async remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    await this.service.remove(id);
  }
}
