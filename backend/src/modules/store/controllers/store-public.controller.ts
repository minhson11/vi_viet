import { Body, Controller, Get, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { StoreService } from '../services/store.service.js';
import { Public } from '../../../common/decorators/public.decorator.js';
import { DeliveryQuoteDto } from '../dto/delivery-quote.dto.js';

@Controller('store')
export class StorePublicController {
  constructor(private readonly storeService: StoreService) {}

  @Public()
  @Get()
  getStore() {
    return this.storeService.getStore();
  }

  @Public()
  @HttpCode(HttpStatus.OK)
  @Post('delivery-quote')
  getDeliveryQuote(@Body() dto: DeliveryQuoteDto) {
    return this.storeService.getDeliveryQuote(dto);
  }
}
