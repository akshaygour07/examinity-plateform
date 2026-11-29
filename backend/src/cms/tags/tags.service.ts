import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../../database/prisma.service";
import { TagDto } from "./tags.dto";
@Injectable()
export class TagsService {
  constructor(private readonly p: PrismaService) {}
  list() {
    return this.p.cmsTag.findMany({ orderBy: { name: "asc" } }).then((data) => ({ data }));
  }
  async save(id: string | undefined, d: TagDto) {
    try {
      return { data: id ? await this.p.cmsTag.update({ where: { id }, data: d }) : await this.p.cmsTag.create({ data: d }) };
    } catch {
      throw new ConflictException({ code: "tag_slug_conflict" });
    }
  }
  async deactivate(id: string) {
    const data = await this.p.cmsTag.update({ where: { id }, data: { isActive: false } }).catch(() => null);
    if (!data) throw new NotFoundException();
    return { data };
  }
}
