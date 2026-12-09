import { Injectable } from "@nestjs/common";

/**
 * M3 currently exposes workflows only for CMS revision IDs. This boundary keeps
 * Question Bank independent of that implementation until M3 exposes the
 * required generic external-resource workflow contract.
 */
@Injectable()
export class M3WorkflowAdapter {
  readonly integrationStatus = "PENDING_M3_EXTERNAL_WORKFLOW_CONTRACT" as const;
}
