import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiProperty, ApiTags } from '@nestjs/swagger';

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
    return { status: 'ready' };
  }
}
