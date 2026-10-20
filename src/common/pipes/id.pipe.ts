import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';
@Injectable()
export class IdPipe implements PipeTransform<string, number> {
  transform(value: string): number {
    const id = Number(value);
    if (
      !/^[1-9]\d*$/.test(value) ||
      !Number.isSafeInteger(id) ||
      id > 2147483647
    ) {
      throw new BadRequestException('Kimlik pozitif bir integer olmalı.');
    }
    return id;
  }
}
