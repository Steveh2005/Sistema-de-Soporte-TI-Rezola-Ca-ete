export interface CurrentSession {
  cuentaId: number;
  nombreUsuario: string;
  persona: { personaId: number; nombres: string; apellidos: string };
  roles: Array<{ codigo: string; nombre: string }>;
  permisos: string[];
  debeCambiarPassword: boolean;
}

export interface LoginInput {
  nombreUsuario: string;
  password: string;
}
