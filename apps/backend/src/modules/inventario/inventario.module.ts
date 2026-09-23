import { Module } from '@nestjs/common';
import { SeguridadModule } from '../seguridad/seguridad.module';
import { InventarioService } from './application/inventario.service';
import { IdentificadorBienService } from './application/identificador-bien.service';
import { BienRepository } from './infrastructure/persistence/bien.repository';
import { InventarioCatalogoRepository } from './infrastructure/persistence/inventario-catalogo.repository';
import { IdentificadorBienRepository } from './infrastructure/persistence/identificador-bien.repository';
import { InventarioController } from './presentation/inventario.controller';
@Module({
  imports: [SeguridadModule],
  controllers: [InventarioController],
  providers: [
    InventarioService,
    IdentificadorBienService,
    BienRepository,
    InventarioCatalogoRepository,
    IdentificadorBienRepository,
  ],
})
export class InventarioModule {}
