import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus } from '@nestjs/common';
import type { Request, Response } from 'express';
import { randomUUID } from 'node:crypto';
import { OrganizacionError } from '../domain/organizacion.errors';

@Catch()
export class OrganizacionExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const request = host.switchToHttp().getRequest<Request>();
    const response = host.switchToHttp().getResponse<Response>();
    const requestId = request.get('x-request-id')?.slice(0, 100) || randomUUID();

    if (exception instanceof OrganizacionError) {
      response.status(exception.status).json({
        error: {
          code: exception.code,
          message: exception.message,
          details: exception.details,
          requestId,
        },
      });
      return;
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const payload = exception.getResponse();
      const details = typeof payload === 'object' ? payload : {};
      response.status(status).json({
        error: {
          code:
            status === 401
              ? 'AUTENTICACION_REQUERIDA'
              : status === 403
                ? 'PERMISO_DENEGADO'
                : 'SOLICITUD_INVALIDA',
          message:
            status === 401
              ? 'Se requiere una sesión válida.'
              : status === 403
                ? 'No cuenta con el permiso requerido.'
                : 'La solicitud no es válida.',
          details,
          requestId,
        },
      });
      return;
    }

    response.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      error: {
        code: 'ERROR_INTERNO',
        message: 'Ocurrió un error inesperado.',
        details: {},
        requestId,
      },
    });
  }
}
