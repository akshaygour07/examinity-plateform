import { Controller, Get, Param, ParseUUIDPipe, Query } from "@nestjs/common";
import { PublicContentService } from "./public-content.service";
import { PublicContentQueryDto } from "./public-content.dto";
@Controller("public/content")
export class PublicContentController {
  constructor(private readonly s: PublicContentService) {}
  @Get() list(@Query() query: PublicContentQueryDto) {
    return this.s.list(query);
  }
  @Get("id/:contentId") id(@Param("contentId", ParseUUIDPipe) id: string) {
    return this.s.id(id);
  }
  @Get("exams/:examId") exam(@Param("examId", ParseUUIDPipe) id: string, @Query() query: PublicContentQueryDto) {
    return this.s.exam(id, query);
  }
  @Get(":slug") slug(@Param("slug") slug: string, @Query("locale") l?: string) {
    return this.s.slug(slug, l);
  }
}
