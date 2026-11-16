export interface CredencialCuenta {
  cuentaId: number;
  personaId: number;
  nombreUsuario: string;
  estadoCuenta: 'ACTIVA' | 'BLOQUEADA' | 'DESACTIVADA';
  estadoPersona: 'ACTIVO' | 'INACTIVO';
  nombres: string;
  apellidos: string;
  hashScrypt: string;
  debeCambiarPassword: boolean;
  bloqueadoHasta: Date | null;
  fechaExpiracionTemporal: Date | null;
}

export interface RolSesion {
  codigo: string;
  nombre: string;
}

export interface SesionActual {
  cuentaId: number;
  nombreUsuario: string;
  persona: { personaId: number; nombres: string; apellidos: string };
  roles: RolSesion[];
  permisos: string[];
  debeCambiarPassword: boolean;
}

export interface NuevaSesion {
  token: string;
  tokenHash: Buffer;
  expiracionAbsoluta: Date;
}

export interface BootstrapAdministradorInput {
  persona:
    | { tipo: 'existente'; personaId: number }
    | { tipo: 'nueva'; nombres: string; apellidos: string; observaciones?: string };
  nombreUsuario: string;
  hashScrypt: string;
}
