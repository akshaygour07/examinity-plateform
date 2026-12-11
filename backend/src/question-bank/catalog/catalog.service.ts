import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { AuditService } from "../../audit/audit.service";
import type { InternalPrincipal } from "../../auth/auth0.guard";
import { PrismaService } from "../../database/prisma.service";
import { DIFFICULTY_LEVELS } from "../common/enums/difficulty-level.enum";
import { QUESTION_TYPES } from "../common/enums/question-type.enum";
import { CreateTagDto, ListTagsDto, UpdateTagDto } from "./dto/catalog.dto";

/** Manages question tags and provides the supported question catalogues. */
@Injectable()
export class QuestionCatalogService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}
  questionTypes() {
    return { data: QUESTION_TYPES.map((code) => ({ code, active: true })) };
  }
  difficultyLevels() {
    return { data: DIFFICULTY_LEVELS.map((code) => ({ code })) };
  }
  cognitiveLevels() {
    return { data: ["REMEMBER", "UNDERSTAND", "APPLY", "ANALYZE", "EVALUATE", "CREATE"].map((code) => ({ code })) };
  }
  sourceTypes() {
    return {
      data: ["ORIGINAL", "PREVIOUS_YEAR_PAPER", "REFERENCE_BOOK", "OFFICIAL_EXAM", "FACULTY_CREATED", "INSTITUTION_CREATED", "OTHER"].map(
        (code) => ({ code }),
      ),
    };
  }
  async tags(query: ListTagsDto) {
    const where = {
      ...(query.active === undefined ? {} : { active: query.active }),
      ...(query.query ? { name: { contains: query.query.trim(), mode: "insensitive" as const } } : {}),
    };
    const [total, data] = await this.prisma.$transaction([
      this.prisma.questionBankTag.count({ where }),
      this.prisma.questionBankTag.findMany({ where, orderBy: { name: "asc" }, skip: (query.page - 1) * query.limit, take: query.limit }),
    ]);
    return { data, pagination: { page: query.page, limit: query.limit, total, total_pages: Math.ceil(total / query.limit) } };
  }
  async createTag(dto: CreateTagDto, actor: InternalPrincipal, requestId: string) {
    const normalizedName = this.normalize(dto.name);
    try {
      const tag = await this.prisma.questionBankTag.create({
        data: { name: dto.name.trim(), normalizedName, description: dto.description?.trim() ?? null, createdBy: actor.id },
      });
      await this.audit.record({
        actorUserId: actor.id,
        action: "QUESTION_TAG_CREATED",
        resourceType: "question_tag",
        resourceId: tag.id,
        requestId,
        result: "SUCCESS",
      });
      return { data: tag };
    } catch (error: unknown) {
      if ((error as { code?: unknown }).code === "P2002")
        throw new ConflictException({ code: "QUESTION_TAG_EXISTS", message: "A tag with this name already exists." });
      throw error;
    }
  }
  async updateTag(id: string, dto: UpdateTagDto, actor: InternalPrincipal, requestId: string) {
    const tag = await this.prisma.questionBankTag.findUnique({ where: { id } });
    if (!tag) throw new NotFoundException({ code: "QUESTION_TAG_NOT_FOUND", message: "The tag was not found." });
    try {
      const updated = await this.prisma.questionBankTag.update({
        where: { id },
        data: {
          ...(dto.name ? { name: dto.name.trim(), normalizedName: this.normalize(dto.name) } : {}),
          ...(dto.description !== undefined ? { description: dto.description.trim() || null } : {}),
        },
      });
      await this.audit.record({
        actorUserId: actor.id,
        action: "QUESTION_TAG_UPDATED",
        resourceType: "question_tag",
        resourceId: id,
        requestId,
        result: "SUCCESS",
      });
      return { data: updated };
    } catch (error: unknown) {
      if ((error as { code?: unknown }).code === "P2002")
        throw new ConflictException({ code: "QUESTION_TAG_EXISTS", message: "A tag with this name already exists." });
      throw error;
    }
  }
  async deactivateTag(id: string, actor: InternalPrincipal, requestId: string) {
    const tag = await this.prisma.questionBankTag.update({ where: { id }, data: { active: false } }).catch(() => null);
    if (!tag) throw new NotFoundException({ code: "QUESTION_TAG_NOT_FOUND", message: "The tag was not found." });
    await this.audit.record({
      actorUserId: actor.id,
      action: "QUESTION_TAG_DEACTIVATED",
      resourceType: "question_tag",
      resourceId: id,
      requestId,
      result: "SUCCESS",
    });
    return { data: tag };
  }
  private normalize(value: string) {
    return value.trim().replace(/\s+/g, " ").toLocaleLowerCase("en-US");
  }
}
