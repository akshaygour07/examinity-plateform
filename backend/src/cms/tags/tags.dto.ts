import { IsBoolean, IsOptional, IsString, Length, Matches } from "class-validator";
export class TagDto {
  @IsString() @Length(1, 100) name!: string;
  @IsString() @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/) slug!: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsBoolean() isActive?: boolean;
}
