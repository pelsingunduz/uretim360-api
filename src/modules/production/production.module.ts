import { Module } from '@nestjs/common';
import { ProductionController } from './production.controller';
import { ProductionHistoryController } from './production-history.controller';
import { ProductionHistoryService } from './production-history.service';
import { ProductionReferenceService } from './production-reference.service';
import { ProductionService } from './production.service';
@Module({
  controllers: [ProductionController, ProductionHistoryController],
  providers: [
    ProductionService,
    ProductionReferenceService,
    ProductionHistoryService,
  ],
})
export class ProductionModule {}
