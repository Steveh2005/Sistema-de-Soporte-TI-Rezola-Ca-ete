import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { Request, Response } from 'express';
import { PrioridadError } from '../domain/prioridad.errors';

@Catch()
export class PrioridadExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const request = host.switchToHttp().getRequest<Request>();
    const response = host.switchToHttp().getResponse<Response>();
    const requestId = request.get('x-request-id')?.slice(0, 100) || randomUUID();
    if (exception instanceof PrioridadError) {
      response.status(exception.status).json({
        error: { code: exception.code, message: exception.message, details: {}, requestId },
      });
      return;
    }
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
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
              ? 'Se requiere una sesi\u00f3n v\u00e1lida.'
              : status === 403
                ? 'No cuenta con el permiso requerido.'
                : 'La solicitud no es v\u00e1lida.',
          details: exception.getResponse(),
          requestId,
        },
      });
      return;
    }
    response.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      error: {
        code: 'ERROR_INTERNO',
        message: 'Ocurri\u00f3 un error inesperado.',
        details: {},
        requestId,
      },
    });
  }
}
