import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiProperty, ApiTags } from '@nestjs/swagger';
import { DatabaseService } from '../../../infrastructure/database/database.service';

class LiveResponseDto {
  @ApiProperty({ enum: ['ok'], example: 'ok' })
  status!: 'ok';
}

class ReadyResponseDto {
  @ApiProperty({ enum: ['ready'], example: 'ready' })
  status!: 'ready';
}

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(private readonly database: DatabaseService) {}

  @Get('live')
  @ApiOperation({ summary: 'Comprueba que el proceso está activo' })
  @ApiOkResponse({ type: LiveResponseDto })
  live(): LiveResponseDto {
    return { status: 'ok' };
  }

  @Get('ready')
  @ApiOperation({ summary: 'Comprueba que el scaffold técnico está listo' })
  @ApiOkResponse({ type: ReadyResponseDto })
  ready(): ReadyResponseDto {
    if (this.database.configured && !this.database.initialized) {
      throw new ServiceUnavailableException('La base de datos no está disponible.');
    }
    return { status: 'ready' };
  }
}
