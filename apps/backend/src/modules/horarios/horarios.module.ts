import { Module } from '@nestjs/common';
import { SeguridadModule } from '../seguridad/seguridad.module';
import { HorariosController } from './presentation/horarios.controller';
import { HorariosService } from './application/horarios.service';

@Module({
  imports: [SeguridadModule],
  controllers: [HorariosController],
  providers: [HorariosService],
})
export class HorariosModule {}
