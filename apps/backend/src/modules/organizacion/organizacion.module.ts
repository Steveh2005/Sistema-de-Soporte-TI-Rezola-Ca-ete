import { Module } from '@nestjs/common';
import { SeguridadModule } from '../seguridad/seguridad.module';
import {
  ActivarFuncionInstitucionalUseCase,
  ActualizarPersonaUseCase,
  ActivarUbicacionFisicaUseCase,
  ActivarUnidadOrganizacionalUseCase,
  ActualizarFuncionInstitucionalUseCase,
  ActualizarUbicacionFisicaUseCase,
  ActualizarUnidadOrganizacionalUseCase,
  AsignarFuncionInstitucionalUseCase,
  AsignarPersonaAUnidadUseCase,
  CambiarUbicacionPadreUseCase,
  CambiarUnidadPadreUseCase,
  CrearFuncionInstitucionalUseCase,
  CrearPersonaUseCase,
  CrearUbicacionFisicaUseCase,
  CrearUnidadOrganizacionalUseCase,
  FinalizarAsignacionFuncionInstitucionalUseCase,
  FinalizarAsignacionOrganizacionalUseCase,
  InactivarFuncionInstitucionalUseCase,
  InactivarUbicacionFisicaUseCase,
  InactivarUnidadOrganizacionalUseCase,
  OrganizacionQueryService,
  ReasignarPersonaAUnidadUseCase,
  RegistrarAliasUnidadUseCase,
} from './application/organizacion.use-cases';
import { Clock, SystemClock } from './domain/clock';
import {
  AsignacionFuncionInstitucionalRepository,
  AsignacionOrganizacionalRepository,
  FuncionInstitucionalRepository,
  PersonaRepository,
  UbicacionFisicaRepository,
  UnidadOrganizacionalRepository,
} from './domain/repositories/organizacion.repositories';
import { SqlAsignacionOrganizacionalRepository } from './infrastructure/persistence/asignacion-organizacional.repository';
import { TypeOrmFuncionInstitucionalRepository } from './infrastructure/persistence/funcion-institucional.repository';
import { TypeOrmUbicacionFisicaRepository } from './infrastructure/persistence/ubicacion-fisica.repository';
import { TypeOrmUnidadOrganizacionalRepository } from './infrastructure/persistence/unidad-organizacional.repository';
import { SqlAsignacionFuncionInstitucionalRepository } from './infrastructure/persistence/asignacion-funcion-institucional.repository';
import { SqlPersonaRepository } from './infrastructure/persistence/persona.repository';
import { TransactionManagerPort } from './application/ports/transaction-manager.port';
import { DatabaseTransactionManager } from './infrastructure/transaction/transaction-manager.adapter';
import { AuditoriaPort } from './application/ports/auditoria.port';
import { SqlAuditoriaOrganizacionAdapter } from './infrastructure/auditoria/auditoria.adapter';
import { OrganizacionMutationExecutor } from './application/organizacion-mutation.executor';
import {
  AsignacionesOrganizacionController,
  FuncionesInstitucionalesController,
  PersonasOrganizacionController,
  UbicacionesFisicasController,
  UnidadesOrganizacionalesController,
} from './presentation/organizacion.controllers';

const useCases = [
  CrearUnidadOrganizacionalUseCase,
  CrearPersonaUseCase,
  ActualizarPersonaUseCase,
  ActualizarUnidadOrganizacionalUseCase,
  CambiarUnidadPadreUseCase,
  ActivarUnidadOrganizacionalUseCase,
  InactivarUnidadOrganizacionalUseCase,
  RegistrarAliasUnidadUseCase,
  CrearUbicacionFisicaUseCase,
  ActualizarUbicacionFisicaUseCase,
  CambiarUbicacionPadreUseCase,
  ActivarUbicacionFisicaUseCase,
  InactivarUbicacionFisicaUseCase,
  AsignarPersonaAUnidadUseCase,
  ReasignarPersonaAUnidadUseCase,
  FinalizarAsignacionOrganizacionalUseCase,
  CrearFuncionInstitucionalUseCase,
  ActualizarFuncionInstitucionalUseCase,
  ActivarFuncionInstitucionalUseCase,
  InactivarFuncionInstitucionalUseCase,
  AsignarFuncionInstitucionalUseCase,
  FinalizarAsignacionFuncionInstitucionalUseCase,
];

@Module({
  imports: [SeguridadModule],
  controllers: [
    UnidadesOrganizacionalesController,
    UbicacionesFisicasController,
    PersonasOrganizacionController,
    AsignacionesOrganizacionController,
    FuncionesInstitucionalesController,
  ],
  providers: [
    {
      provide: UnidadOrganizacionalRepository,
      useClass: TypeOrmUnidadOrganizacionalRepository,
    },
    { provide: UbicacionFisicaRepository, useClass: TypeOrmUbicacionFisicaRepository },
    {
      provide: AsignacionOrganizacionalRepository,
      useClass: SqlAsignacionOrganizacionalRepository,
    },
    { provide: PersonaRepository, useClass: SqlPersonaRepository },
    TypeOrmFuncionInstitucionalRepository,
    {
      provide: FuncionInstitucionalRepository,
      useExisting: TypeOrmFuncionInstitucionalRepository,
    },
    {
      provide: AsignacionFuncionInstitucionalRepository,
      useClass: SqlAsignacionFuncionInstitucionalRepository,
    },
    { provide: TransactionManagerPort, useClass: DatabaseTransactionManager },
    { provide: AuditoriaPort, useClass: SqlAuditoriaOrganizacionAdapter },
    OrganizacionMutationExecutor,
    OrganizacionQueryService,
    ...useCases,
    { provide: Clock, useClass: SystemClock },
  ],
})
export class OrganizacionModule {}
