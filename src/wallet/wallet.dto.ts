import {
  IsBoolean,
  IsEnum,
  IsNotEmpty,
  IsNumberString,
  IsOptional,
} from 'class-validator';
import { EChangePath } from '../crypto/enum/crypto.enum';

export class CreateWalletDto {
  @IsNumberString()
  @IsNotEmpty()
  public account: string;

  @IsNumberString()
  @IsNotEmpty()
  public index: string;

  @IsEnum(EChangePath)
  @IsOptional()
  public change?: EChangePath;

  @IsBoolean()
  @IsOptional()
  public isHarden?: boolean;
}
