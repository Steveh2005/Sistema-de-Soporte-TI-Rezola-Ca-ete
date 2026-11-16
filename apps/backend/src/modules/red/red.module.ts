import { Module } from '@nestjs/common';
import { SeguridadModule } from '../seguridad/seguridad.module';
import { RedController } from './presentation/red.controller';
import { RedService } from './application/red.service';
@Module({ imports: [SeguridadModule], controllers: [RedController], providers: [RedService] })
export class RedModule {}
