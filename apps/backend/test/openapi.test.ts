import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

describe('OpenAPI', () => {
  let app: INestApplication;
  const previousNodeEnv = process.env.NODE_ENV;
  const previousDatabaseSkipInitialization = process.env.DATABASE_SKIP_INITIALIZATION;

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.DATABASE_SKIP_INITIALIZATION = 'true';
    vi.resetModules();
    const { createApplication } = await import('../src/bootstrap');
    app = await createApplication();
    await app.init();
  });

  afterAll(async () => {
    if (app) await app.close();
    if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousNodeEnv;
    if (previousDatabaseSkipInitialization === undefined)
      delete process.env.DATABASE_SKIP_INITIALIZATION;
    else process.env.DATABASE_SKIP_INITIALIZATION = previousDatabaseSkipInitialization;
  });

  it('publica el documento en la ruta aprobada', async () => {
    const response = await request(app.getHttpServer()).get('/api/openapi.json').expect(200);
    expect(response.body.openapi).toMatch(/^3\./);
    expect(response.body.paths).toHaveProperty('/health/live');
    expect(response.body.paths).toHaveProperty('/health/ready');
    expect(response.body.paths).toHaveProperty('/api/v1/auth/csrf');
    expect(response.body.paths).toHaveProperty('/api/v1/auth/login');
    expect(response.body.paths).toHaveProperty('/api/v1/auth/logout');
    expect(response.body.paths).toHaveProperty('/api/v1/auth/me');
    expect(response.body.paths).toHaveProperty('/api/v1/componentes-accesorios');
    expect(response.body.components.schemas.LiveResponseDto.properties.status).toBeDefined();
    expect(response.body.components.schemas.SesionActualResponseDto.properties).toMatchObject({
      cuentaId: { type: 'number' },
      nombreUsuario: { type: 'string' },
      debeCambiarPassword: { type: 'boolean' },
    });
  });

  it('no publica Swagger UI en test', async () => {
    await request(app.getHttpServer()).get('/api/docs').expect(404);
  });

  it('documenta respuestas estructuradas de Organización', async () => {
    const { body } = await request(app.getHttpServer()).get('/api/openapi.json').expect(200);
    const schemaOf = (path: string, method = 'get', status = '200') =>
      body.paths[path][method].responses[status].content['application/json'].schema;

    expect(schemaOf('/api/v1/unidades-organizacionales').$ref).toContain('UnidadesPageResponseDto');
    expect(schemaOf('/api/v1/unidades-organizacionales/arbol').items.$ref).toContain(
      'UnidadResponseDto',
    );
    expect(schemaOf('/api/v1/unidades-organizacionales/{unidadId}/aliases').items.$ref).toContain(
      'AliasUnidadResponseDto',
    );
    expect(schemaOf('/api/v1/ubicaciones-fisicas').$ref).toContain('UbicacionesPageResponseDto');
    expect(schemaOf('/api/v1/personas').$ref).toContain('PersonasPageResponseDto');
    expect(
      schemaOf('/api/v1/personas/{personaId}/asignaciones-organizacionales').items.$ref,
    ).toContain('AsignacionOrganizacionalResponseDto');
    expect(
      schemaOf('/api/v1/personas/{personaId}/asignaciones-funciones-institucionales').items.$ref,
    ).toContain('AsignacionFuncionResponseDto');
    expect(schemaOf('/api/v1/funciones-institucionales').$ref).toContain(
      'FuncionesPageResponseDto',
    );
    expect(JSON.stringify(body.components.schemas)).not.toContain('Buffer');
  });

  it('documenta los comandos combinados de Inventario', async () => {
    const { body } = await request(app.getHttpServer()).get('/api/openapi.json').expect(200);
    const paths = body.paths as Record<
      string,
      Record<string, { responses: Record<string, unknown> }>
    >;
    for (const path of [
      '/api/v1/bienes-tecnologicos/{bienId}/movimientos/entregar',
      '/api/v1/bienes-tecnologicos/{bienId}/movimientos/reasignar',
    ])
      expect(paths[path]?.post?.responses['201']).toBeDefined();
    const schemas = body.components.schemas as Record<
      string,
      { properties?: Record<string, unknown> }
    >;
    expect(schemas.EntregarBienDto?.properties).toMatchObject({
      modalidad: { enum: ['INDIVIDUAL', 'UNIDAD_ORGANIZACIONAL'] },
      fechaEfectiva: { type: 'string', format: 'date-time' },
    });
    expect(schemas.ReasignarMovimientoBienDto?.properties).toMatchObject({
      version: { type: 'string' },
    });
    expect(schemas.EntregarBienDto?.properties).not.toHaveProperty('secuencia');
    expect(schemas.EntregarBienDto?.properties).not.toHaveProperty('unidadOrigenId');
    expect(schemas.EntregarBienDto?.properties).not.toHaveProperty('ubicacionOrigenId');
    expect(schemas.MovimientoAsignacionCommandResponseDto?.properties).toMatchObject({
      asignacionId: { type: 'number' },
      asignacionVersion: { type: 'string' },
      movimientoId: { type: 'number' },
      fechaEfectiva: { type: 'string', format: 'date-time' },
    });
  });

  it('documenta scalars nullable de Soporte y Prioridad', async () => {
    const { body } = await request(app.getHttpServer()).get('/api/openapi.json').expect(200);
    const schemas = body.components.schemas as Record<
      string,
      { properties: Record<string, { type?: string; nullable?: boolean; maxLength?: number }> }
    >;

    const expectNullableString = (schema: string, property: string, maxLength: number) => {
      const schemaDefinition = schemas[schema];
      if (schemaDefinition === undefined) {
        throw new Error(`No se encontró el schema OpenAPI ${schema}.`);
      }

      const propertyDefinition = schemaDefinition.properties[property];
      if (propertyDefinition === undefined) {
        throw new Error(`No se encontró la propiedad OpenAPI ${schema}.${property}.`);
      }

      expect(propertyDefinition).toMatchObject({
        type: 'string',
        nullable: true,
        maxLength,
      });
      expect(propertyDefinition.type).not.toBe('object');
    };

    const expectNullableNumber = (schema: string, property: string) => {
      const schemaDefinition = schemas[schema];
      if (schemaDefinition === undefined) {
        throw new Error(`No se encontró el schema OpenAPI ${schema}.`);
      }

      const propertyDefinition = schemaDefinition.properties[property];
      if (propertyDefinition === undefined) {
        throw new Error(`No se encontró la propiedad OpenAPI ${schema}.${property}.`);
      }

      expect(propertyDefinition).toMatchObject({
        type: expect.stringMatching(/^(integer|number)$/),
        nullable: true,
      });
      expect(propertyDefinition.type).not.toBe('object');
    };

    expectNullableNumber('CrearIncidenciaDto', 'bienTecnologicoId');
    expectNullableNumber('CrearSolicitudDto', 'personaSolicitanteId');
    expectNullableString('CrearSolicitudDto', 'referenciasExternas', 1000);
    expectNullableString('CrearSolicitudDto', 'remitenteSnapshot', 300);
    expectNullableString('CrearSolicitudDto', 'observaciones', 1000);
    expectNullableString('CrearIncidenciaDto', 'referenciaOriginalBien', 500);
    expectNullableString('CrearIncidenciaDto', 'observaciones', 1000);
    expectNullableString('CambioEstadoDto', 'motivo', 1000);
    expectNullableString('CambioEstadoDto', 'observaciones', 1000);
    expectNullableString('CrearClasificacionDto', 'descripcion', 1000);
    expectNullableString('CrearPoliticaPrioridadDto', 'descripcion', 1000);
    expectNullableString('CrearPoliticaPrioridadDto', 'observaciones', 1000);
    expectNullableString('ActualizarPoliticaPrioridadDto', 'descripcion', 1000);
    expectNullableString('ActualizarPoliticaPrioridadDto', 'observaciones', 1000);
  });
});
