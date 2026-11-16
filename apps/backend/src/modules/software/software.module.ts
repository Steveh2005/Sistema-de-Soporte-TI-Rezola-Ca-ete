import { Module } from '@nestjs/common';
import { SeguridadModule } from '../seguridad/seguridad.module';
import { SoftwareService } from './application/software.service';
import { SoftwareController } from './presentation/software.controller';
@Module({
  imports: [SeguridadModule],
  controllers: [SoftwareController],
  providers: [SoftwareService],
})
export class SoftwareModule {}
