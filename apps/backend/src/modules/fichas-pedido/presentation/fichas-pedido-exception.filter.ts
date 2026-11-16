import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { FichaPedidoError } from '../domain/fichas-pedido.errors';

function mensajeHttpSeguro(exception: HttpException): string {
  const status = exception.getStatus();
  if (status === 401) {
    return 'El token de seguridad venció o no es válido. Recargue la página e intente nuevamente.';
  }
  if (status === 403) return 'No cuenta con el permiso requerido.';

  const response = exception.getResponse();
  if (typeof response === 'object' && response !== null) {
    const message = (response as { message?: string | string[] }).message;
    if (Array.isArray(message)) return message[0] ?? 'La solicitud no es válida.';
    if (typeof message === 'string') return message;
  }
  return typeof response === 'string' ? response : 'La solicitud no es válida.';
}

@Catch()
export class FichasPedidoExceptionFilter implements ExceptionFilter {
  catch(e: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse();
    const req = host.switchToHttp().getRequest();
    const requestId = req.get('x-request-id')?.slice(0, 100) || randomUUID();
    if (e instanceof FichaPedidoError) {
      res
        .status(e.status)
        .json({ error: { code: e.code, message: e.message, details: {}, requestId } });
      return;
    }
    if (e instanceof HttpException) {
      const s = e.getStatus();
      res.status(s).json({
        error: {
          code:
            s === 401
              ? 'AUTENTICACION_REQUERIDA'
              : s === 403
                ? 'PERMISO_DENEGADO'
                : 'SOLICITUD_INVALIDA',
          message: mensajeHttpSeguro(e),
          details: {},
          requestId,
        },
      });
      return;
    }
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      error: {
        code: 'ERROR_INTERNO',
        message: 'Ocurrió un error inesperado.',
        details: {},
        requestId,
      },
    });
  }
}
