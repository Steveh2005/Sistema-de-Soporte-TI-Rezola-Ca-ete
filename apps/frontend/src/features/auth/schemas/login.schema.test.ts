import { describe, expect, it } from 'vitest';
import { loginSchema } from './login.schema';

describe('loginSchema', () => {
  it('valida username y password dentro del rango aprobado', () => {
    expect(
      loginSchema.safeParse({ nombreUsuario: ' usuario ', password: 'password-seguro-123' })
        .success,
    ).toBe(true);
    expect(loginSchema.safeParse({ nombreUsuario: '', password: 'corta' }).success).toBe(false);
  });

  it('no transforma la contraseña', () => {
    const result = loginSchema.parse({
      nombreUsuario: ' usuario ',
      password: '  password-seguro  ',
    });
    expect(result.nombreUsuario).toBe('usuario');
    expect(result.password).toBe('  password-seguro  ');
  });
});
