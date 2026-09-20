import { ApiProperty } from '@nestjs/swagger';
import { IsString, Length, MaxLength } from 'class-validator';

export class LoginRequestDto {
  @ApiProperty({ maxLength: 100, example: 'usuario' })
  @IsString()
  @MaxLength(100)
  nombreUsuario!: string;

  @ApiProperty({ minLength: 12, maxLength: 128, writeOnly: true })
  @IsString()
  @Length(12, 128)
  password!: string;
}
