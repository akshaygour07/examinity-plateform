import { Body, Controller, Get, Param, ParseUUIDPipe, Put, UseGuards } from "@nestjs/common";
import { Auth0Guard } from "../../auth/auth0.guard";
import { AuthorizationGuard } from "../../auth/authorization.guard";
import { RequirePermissions } from "../../auth/authorization";
import { PrismaService } from "../../database/prisma.service";
import { SeoDto } from "./seo.dto";
@UseGuards(Auth0Guard, AuthorizationGuard)
@Controller("admin/cms/revisions")
export class SeoController {
  constructor(private readonly p: PrismaService) {}
  @Get(":revisionId/seo") @RequirePermissions("cms.seo.read") async get(@Param("revisionId", ParseUUIDPipe) id: string) {
    return { data: await this.p.cmsContentSeo.findUnique({ where: { contentRevisionId: id } }) };
  }
  @Put(":revisionId/seo") @RequirePermissions("cms.seo.manage") async put(
    @Param("revisionId", ParseUUIDPipe) id: string,
    @Body() d: SeoDto,
  ) {
    return {
      data: await this.p.cmsContentSeo.upsert({ where: { contentRevisionId: id }, create: { contentRevisionId: id, ...d }, update: d }),
    };
  }
}
