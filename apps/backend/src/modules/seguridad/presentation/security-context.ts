import type { Request } from 'express';
import type { SesionActual } from '../domain/seguridad.models';

export interface AuthenticatedRequest extends Request {
  currentUser: SesionActual;
}
