import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../../database/prisma.service";
import { RedirectDto } from "./redirect.dto";

@Injectable()
export class RedirectService {
  constructor(private readonly prisma: PrismaService) {}
  async list() {
    return { data: await this.prisma.cmsUrlRedirect.findMany({ orderBy: { sourcePath: "asc" } }) };
  }
  async create(dto: RedirectDto) {
    await this.validate(dto.sourcePath!, dto.targetPath!);
    return {
      data: await this.prisma.cmsUrlRedirect.create({
        data: dto as { sourcePath: string; targetPath: string; redirectType?: number; isActive?: boolean },
      }),
    };
  }
  async update(id: string, dto: RedirectDto) {
    const current = await this.get(id);
    const sourcePath = dto.sourcePath ?? current.sourcePath;
    const targetPath = dto.targetPath ?? current.targetPath;
    await this.validate(sourcePath, targetPath, id);
    return { data: await this.prisma.cmsUrlRedirect.update({ where: { id }, data: dto }) };
  }
  async deactivate(id: string) {
    await this.get(id);
    return { data: await this.prisma.cmsUrlRedirect.update({ where: { id }, data: { isActive: false } }) };
  }
  private async get(id: string) {
    const redirect = await this.prisma.cmsUrlRedirect.findUnique({ where: { id } });
    if (!redirect) throw new NotFoundException({ code: "redirect_not_found", message: "Redirect was not found." });
    return redirect;
  }
  private async validate(sourcePath: string, targetPath: string, excludedId?: string) {
    if (sourcePath === targetPath)
      throw new ConflictException({ code: "redirect_self_reference", message: "A redirect cannot target its own source path." });
    const redirects = await this.prisma.cmsUrlRedirect.findMany({
      where: { isActive: true, ...(excludedId ? { id: { not: excludedId } } : {}) },
      select: { sourcePath: true, targetPath: true },
    });
    const next = new Map(redirects.map((item) => [item.sourcePath, item.targetPath]));
    next.set(sourcePath, targetPath);
    const visited = new Set<string>();
    let cursor = sourcePath;
    while (next.has(cursor)) {
      if (visited.has(cursor)) throw new ConflictException({ code: "redirect_loop", message: "This redirect would create a loop." });
      visited.add(cursor);
      cursor = next.get(cursor)!;
    }
  }
}
