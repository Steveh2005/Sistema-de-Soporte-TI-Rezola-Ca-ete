import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus } from '@nestjs/common';
import type { Request, Response } from 'express';
import { randomUUID } from 'node:crypto';
import { AtencionTecnicaError } from '../domain/atencion-tecnica.errors';
@Catch()
export class AtencionTecnicaExceptionFilter implements ExceptionFilter {
  catch(e: unknown, h: ArgumentsHost) {
    const q = h.switchToHttp().getRequest<Request>(),
      r = h.switchToHttp().getResponse<Response>(),
      requestId = q.get('x-request-id')?.slice(0, 100) || randomUUID();
    if (e instanceof AtencionTecnicaError)
      return void r
        .status(e.status)
        .json({ error: { code: e.code, message: e.message, details: {}, requestId } });
    if (e instanceof HttpException) {
      const s = e.getStatus();
      return void r.status(s).json({
        error: {
          code:
            s === 401
              ? 'AUTENTICACION_REQUERIDA'
              : s === 403
                ? 'PERMISO_DENEGADO'
                : 'SOLICITUD_INVALIDA',
          message: s === 403 ? 'No cuenta con el permiso requerido.' : 'La solicitud no es válida.',
          details: e.getResponse(),
          requestId,
        },
      });
    }
    return void r.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      error: {
        code: 'ERROR_INTERNO',
        message: 'Ocurrió un error inesperado.',
        details: {},
        requestId,
      },
    });
  }
}
