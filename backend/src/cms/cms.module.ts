import { Module } from "@nestjs/common";
import { Auth0Guard } from "../auth/auth0.guard";
import { AuthorizationGuard } from "../auth/authorization.guard";
import { ContentModule } from "./content/content.module";
import { RevisionsModule } from "./revisions/revisions.module";
import { WorkflowModule } from "./workflow/workflow.module";
import { ReviewsModule } from "./reviews/reviews.module";
import { VerificationsModule } from "./verifications/verifications.module";
import { ApprovalsModule } from "./approvals/approvals.module";
import { PublishingModule } from "./publishing/publishing.module";
import { ContentTypesModule } from "./content-types/content-types.module";
import { CategoriesModule } from "./categories/categories.module";
import { TagsModule } from "./tags/tags.module";
import { AssociationsModule } from "./associations/associations.module";
import { CmsMediaModule } from "./media/cms-media.module";
import { PublicContentModule } from "./public-content/public-content.module";
import { SeoModule } from "./seo/seo.module";
import { RedirectModule } from "./redirects/redirect.module";
import { TranslationsModule } from "./translations/translations.module";
import { ReportingModule } from "./reporting/reporting.module";
import { ClassificationModule } from "./classification/classification.module";
import { SourcesModule } from "./sources/sources.module";

@Module({
  imports: [
    ContentModule,
    RevisionsModule,
    WorkflowModule,
    ReviewsModule,
    VerificationsModule,
    ApprovalsModule,
    PublishingModule,
    ContentTypesModule,
    CategoriesModule,
    TagsModule,
    AssociationsModule,
    CmsMediaModule,
    PublicContentModule,
    SeoModule,
    RedirectModule,
    TranslationsModule,
    ReportingModule,
    ClassificationModule,
    SourcesModule,
  ],
  providers: [Auth0Guard, AuthorizationGuard],
})
export class CmsModule {}
