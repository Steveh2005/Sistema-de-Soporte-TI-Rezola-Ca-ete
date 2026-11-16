import { ArgumentsHost, Catch, ExceptionFilter } from '@nestjs/common';
import type { Response } from 'express';
import { RedError } from '../application/red.service';
@Catch(RedError)
export class RedExceptionFilter implements ExceptionFilter {
  catch(e: RedError, host: ArgumentsHost) {
    const r = host.switchToHttp().getResponse<Response>();
    r.status(e.status).json({ error: { code: e.code, message: e.message } });
  }
}
