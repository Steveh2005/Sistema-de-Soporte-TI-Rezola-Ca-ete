import { Module } from '@nestjs/common';
import { SeguridadModule } from '../seguridad/seguridad.module';
import { InventarioService } from './application/inventario.service';
import { BienRepository } from './infrastructure/persistence/bien.repository';
import { InventarioCatalogoRepository } from './infrastructure/persistence/inventario-catalogo.repository';
import { InventarioController } from './presentation/inventario.controller';
@Module({
  imports: [SeguridadModule],
  controllers: [InventarioController],
  providers: [InventarioService, BienRepository, InventarioCatalogoRepository],
})
export class InventarioModule {}
