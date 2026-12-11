import { Module } from "@nestjs/common";
import { AuditModule } from "../../audit/audit.module";
import { MediaModule } from "../../media/media.module";
import { M1AuditAdapter } from "./m1-audit.adapter";
import { M1MediaAdapter } from "./m1-media.adapter";
import { M2TaxonomyAdapter } from "./m2-taxonomy.adapter";
import { M3WorkflowAdapter } from "./m3-workflow.adapter";

@Module({
  imports: [AuditModule, MediaModule],
  providers: [M1AuditAdapter, M1MediaAdapter, M2TaxonomyAdapter, M3WorkflowAdapter],
  exports: [M1AuditAdapter, M1MediaAdapter, M2TaxonomyAdapter, M3WorkflowAdapter],
})
export class QuestionBankIntegrationsModule {}
