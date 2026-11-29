import { IsBoolean, IsIn, IsOptional, IsString, Length } from "class-validator";
export class RedirectDto {
  @IsString() @Length(1, 500) sourcePath!: string;
  @IsString() @Length(1, 500) targetPath!: string;
  @IsOptional() @IsIn([301, 302]) redirectType?: number;
  @IsOptional() @IsBoolean() isActive?: boolean;
}
