import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Worker } from './entities/worker.entity';
import { WorkersController } from './workers.controller';
import { WorkersService } from './workers.service';
// İşçi bölümünün kablo bağlantıları: controller isteği alır, service işi yürütür.
// forFeature([Worker]), bu bölümde Worker tablosunun repository nesnesini kullanılabilir yapar.
@Module({
  imports: [TypeOrmModule.forFeature([Worker])],
  controllers: [WorkersController],
  providers: [WorkersService],
  exports: [WorkersService],
})
export class WorkersModule {}
