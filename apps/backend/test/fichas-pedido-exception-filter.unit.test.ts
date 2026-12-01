import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import type { ArgumentsHost } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { FichasPedidoExceptionFilter } from '../src/modules/fichas-pedido/presentation/fichas-pedido-exception.filter';

function hostFor(response: { status: ReturnType<typeof vi.fn>; json: ReturnType<typeof vi.fn> }) {
  return {
    switchToHttp: () => ({
      getResponse: () => response,
      getRequest: () => ({ get: () => 'test-request-id' }),
    }),
  } as unknown as ArgumentsHost;
}

describe('FichasPedidoExceptionFilter', () => {
  it('indica cómo recuperar un token CSRF inválido', () => {
    const response = { status: vi.fn().mockReturnThis(), json: vi.fn() };

    new FichasPedidoExceptionFilter().catch(
      new UnauthorizedException('Token CSRF inválido.'),
      hostFor(response),
    );

    expect(response.status).toHaveBeenCalledWith(401);
    expect(response.json).toHaveBeenCalledWith(
      expect.objectContaining({
        error: expect.objectContaining({
          code: 'AUTENTICACION_REQUERIDA',
          message:
            'El token de seguridad venció o no es válido. Recargue la página e intente nuevamente.',
        }),
      }),
    );
  });

  it('conserva el primer error de validación del DTO', () => {
    const response = { status: vi.fn().mockReturnThis(), json: vi.fn() };

    new FichasPedidoExceptionFilter().catch(
      new BadRequestException({ message: ['fechaIntervencion must match the required format'] }),
      hostFor(response),
    );

    expect(response.json).toHaveBeenCalledWith(
      expect.objectContaining({
        error: expect.objectContaining({
          message: 'fechaIntervencion must match the required format',
        }),
      }),
    );
  });
});
