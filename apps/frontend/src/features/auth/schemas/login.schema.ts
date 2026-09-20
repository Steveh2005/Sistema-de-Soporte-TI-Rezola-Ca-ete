import { z } from 'zod';

export const loginSchema = z.object({
  nombreUsuario: z.string().trim().min(1, 'Ingrese el usuario.').max(100),
  password: z
    .string()
    .min(12, 'La contraseña debe tener al menos 12 caracteres.')
    .max(128, 'La contraseña no puede exceder 128 caracteres.'),
});

export type LoginFormValues = z.infer<typeof loginSchema>;
