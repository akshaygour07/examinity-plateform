import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../../database/prisma.service";
import type { Prisma } from "../../generated/prisma/client";
import { ContentTypeDto, UpdateContentTypeDto } from "./content-types.dto";

@Injectable()
export class ContentTypesService {
  constructor(private readonly prisma: PrismaService) {}
  async list() {
    return { data: await this.prisma.cmsContentType.findMany({ orderBy: { displayOrder: "asc" } }) };
  }
  async get(id: string) {
    const data = await this.prisma.cmsContentType.findUnique({ where: { id } });
    if (!data) throw new NotFoundException();
    return { data };
  }
  async create(dto: ContentTypeDto) {
    try {
      return {
        data: await this.prisma.cmsContentType.create({
          data: { ...dto, schemaConfig: dto.schemaConfig as Prisma.InputJsonValue | undefined },
        }),
      };
    } catch {
      throw new ConflictException({ code: "content_type_code_conflict" });
    }
  }
  async update(id: string, dto: UpdateContentTypeDto) {
    const current = await this.get(id);
    if (dto.code && dto.code !== current.data.code && (await this.prisma.cmsContentItem.count({ where: { contentTypeId: id } })))
      throw new ConflictException({ code: "content_type_code_immutable" });
    return {
      data: await this.prisma.cmsContentType.update({
        where: { id },
        data: { ...dto, schemaConfig: dto.schemaConfig as Prisma.InputJsonValue | undefined },
      }),
    };
  }
  async deactivate(id: string) {
    return { data: await this.prisma.cmsContentType.update({ where: { id }, data: { isActive: false } }) };
  }
}
