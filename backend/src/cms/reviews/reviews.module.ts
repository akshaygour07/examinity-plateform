import { Module } from "@nestjs/common";
import { AuditModule } from "../../audit/audit.module";
import { CmsReviewsController } from "./reviews.controller";
import { ReviewsService } from "./reviews.service";
@Module({ imports: [AuditModule], controllers: [CmsReviewsController], providers: [ReviewsService] })
export class ReviewsModule {}
