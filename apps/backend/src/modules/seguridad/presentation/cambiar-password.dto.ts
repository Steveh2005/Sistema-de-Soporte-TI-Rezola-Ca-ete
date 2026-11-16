import { IsString, Length } from 'class-validator';
export class CambiarPasswordDto {
  @IsString() @Length(12, 128) password!: string;
}
