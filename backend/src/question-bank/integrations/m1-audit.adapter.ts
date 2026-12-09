import { Injectable } from "@nestjs/common";
import { AuditService, type AuditInput } from "../../audit/audit.service";

/** Explicit M1 audit boundary for Question Bank mutations. */
@Injectable()
export class M1AuditAdapter {
  constructor(private readonly audit: AuditService) {}
  record(input: AuditInput) {
    return this.audit.record(input);
  }
}
