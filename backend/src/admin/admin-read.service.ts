import { Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../database/prisma.service";
import { effectivePagination } from "../common/effective-pagination";
import { PageQueryDto } from "../common/page-query.dto";
import type { Prisma } from "../generated/prisma/client";

/** Reads administrative activity and the signed-in administrator's own profile. */
@Injectable()
export class AdminReadService {
  constructor(private readonly prisma: PrismaService) {}

  async userActivity(userId: string, query: PageQueryDto) {
    const exists = await this.prisma.user.findUnique({ where: { id: userId }, select: { id: true } });
    if (!exists) throw new NotFoundException({ code: "user_not_found", message: "The application user was not found." });
    const pagination = await effectivePagination(this.prisma, query);
    const where: Prisma.AuditLogWhereInput = {
      OR: [{ actorUserId: userId }, { resourceId: userId }, { metadataJson: { path: ["target_user_id"], equals: userId } }],
    };
    const [total, events] = await this.prisma.$transaction([
      this.prisma.auditLog.count({ where }),
      this.prisma.auditLog.findMany({
        where,
        orderBy: [{ occurredAt: "desc" }, { id: "desc" }],
        skip: (pagination.page - 1) * pagination.page_size,
        take: pagination.page_size,
      }),
    ]);
    return { data: events, pagination: { ...pagination, total } };
  }

  async roleActivity(roleId: string, query: PageQueryDto) {
    const exists = await this.prisma.role.findUnique({ where: { id: roleId }, select: { id: true } });
    if (!exists) throw new NotFoundException({ code: "role_not_found", message: "The role was not found." });
    const pagination = await effectivePagination(this.prisma, query);
    const where: Prisma.AuditLogWhereInput = {
      OR: [{ resourceType: "role", resourceId: roleId }, { metadataJson: { path: ["role_id"], equals: roleId } }],
    };
    const [total, events] = await this.prisma.$transaction([
      this.prisma.auditLog.count({ where }),
      this.prisma.auditLog.findMany({
        where,
        orderBy: [{ occurredAt: "desc" }, { id: "desc" }],
        skip: (pagination.page - 1) * pagination.page_size,
        take: pagination.page_size,
      }),
    ]);
    return { data: events, pagination: { ...pagination, total } };
  }

  async myProfile(subject: string) {
    const user = await this.prisma.user.findUnique({
      where: { auth0Subject: subject },
      include: { profile: true, assignments: { where: { status: "ACTIVE" }, include: { role: true } } },
    });
    if (!user || user.status !== "ACTIVE")
      throw new NotFoundException({ code: "identity_not_active", message: "The active application profile was not found." });
    const now = new Date();
    return {
      data: {
        id: user.id,
        first_name: user.firstName,
        last_name: user.lastName,
        display_name: user.profile?.displayName,
        email: user.email,
        email_verified: user.emailVerified,
        phone_e164: user.phoneE164,
        phone_verified: user.phoneVerified,
        account_status: user.status,
        last_login_at: user.lastLoginAt,
        roles: user.assignments
          .filter((item) => item.role.active && (!item.startsAt || item.startsAt <= now) && (!item.endsAt || item.endsAt > now))
          .map((item) => item.role.code),
        locale: user.profile?.locale ?? "en-IN",
        timezone: user.profile?.timezone ?? "Asia/Kolkata",
      },
    };
  }
}
