import { ConflictException, Injectable, NotFoundException, UnprocessableEntityException } from "@nestjs/common";
import { AuditAction } from "../../audit/audit-actions";
import { AuditService } from "../../audit/audit.service";
import type { InternalPrincipal } from "../../auth/auth0.guard";
import { PrismaService } from "../../database/prisma.service";
import { M3WorkflowAdapter } from "../integrations/m3-workflow.adapter";
import {
  ApprovalDto,
  CancelScheduleDto,
  LifecycleReasonDto,
  PublishQuestionDto,
  ReturnForChangesDto,
  SchedulePublicationDto,
  SubmitQuestionDto,
  UnpublishDto,
} from "./dto/workflow.dto";
import { AssignReviewerDto, ClaimReviewDto, ReviewActionDto, ReviewDecisionDto } from "./dto/review.dto";

type ReviewDecision = ReviewDecisionDto["decision"];

/** Coordinates question-specific review, approval, publication, and lifecycle state. */
@Injectable()
export class QuestionWorkflowService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly m3Workflow: M3WorkflowAdapter,
  ) {}

  /** Starts the shared M3 workflow after verifying the draft is ready for review. */
  async submit(questionId: string, dto: SubmitQuestionDto, actor: InternalPrincipal, requestId: string) {
    const version = await this.version(questionId, dto.version_id, ["DRAFT", "CHANGES_REQUESTED"]);
    this.validateSubmittable(version);
    const workflow = await this.m3Workflow.startWorkflow(version.id, actor.id);
    await this.prisma.$transaction(async (tx) => {
      await tx.questionBankVersion.update({
        where: { id: version.id },
        data: {
          status: "SUBMITTED",
          reviewStatus: "PENDING",
          approvalStatus: "PENDING",
          assignedReviewerId: null,
          workflowReferenceId: workflow.id,
          submittedAt: new Date(),
          updatedBy: actor.id,
        },
      });
      await tx.questionBankQuestion.update({
        where: { id: questionId },
        data: { status: "SUBMITTED", updatedBy: actor.id, rowVersion: { increment: 1 } },
      });
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: AuditAction.QUESTION_SUBMITTED,
          resourceType: "question_version",
          resourceId: version.id,
          requestId,
          result: "SUCCESS",
          metadata: { question_id: questionId, comments: dto.comments ?? null },
        },
        tx,
      );
    });
    return { data: { question_id: questionId, version_id: version.id, status: "SUBMITTED", workflow_reference_id: workflow.id } };
  }

  async retire(questionId: string, dto: LifecycleReasonDto, actor: InternalPrincipal, requestId: string) {
    const question = await this.question(questionId);
    if (question.status !== "PUBLISHED" || !question.currentPublishedVersionId)
      throw new ConflictException({ code: "QUESTION_RETIREMENT_BLOCKED", message: "Only a currently published question can be retired." });
    await this.prisma.$transaction(async (tx) => {
      await tx.questionBankVersion.update({
        where: { id: question.currentPublishedVersionId! },
        data: { status: "RETIRED", updatedBy: actor.id },
      });
      await tx.questionBankQuestion.update({
        where: { id: questionId },
        data: {
          status: "RETIRED",
          retiredAt: new Date(),
          retiredBy: actor.id,
          retirementReason: dto.reason,
          updatedBy: actor.id,
          rowVersion: { increment: 1 },
        },
      });
      await tx.questionBankPublication.updateMany({
        where: { questionId, questionVersionId: question.currentPublishedVersionId!, publicationStatus: "PUBLISHED" },
        data: { publicationStatus: "RETIRED", retiredAt: new Date(), retirementReason: dto.reason },
      });
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: AuditAction.QUESTION_RETIRED,
          resourceType: "question",
          resourceId: questionId,
          requestId,
          result: "SUCCESS",
          metadata: { reason: dto.reason, version_id: question.currentPublishedVersionId },
        },
        tx,
      );
    });
    return { data: { question_id: questionId, status: "RETIRED" } };
  }

  async restore(questionId: string, dto: LifecycleReasonDto, actor: InternalPrincipal, requestId: string) {
    const question = await this.question(questionId);
    if (question.status !== "RETIRED" || !question.currentPublishedVersionId)
      throw new ConflictException({ code: "QUESTION_REVIEW_NOT_ALLOWED", message: "Only an eligible retired question can be restored." });
    await this.prisma.$transaction(async (tx) => {
      await tx.questionBankVersion.update({
        where: { id: question.currentPublishedVersionId! },
        data: { status: "APPROVED", updatedBy: actor.id },
      });
      await tx.questionBankQuestion.update({
        where: { id: questionId },
        data: {
          status: "APPROVED",
          retiredAt: null,
          retiredBy: null,
          retirementReason: null,
          updatedBy: actor.id,
          rowVersion: { increment: 1 },
        },
      });
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: AuditAction.QUESTION_RESTORED,
          resourceType: "question",
          resourceId: questionId,
          requestId,
          result: "SUCCESS",
          metadata: { reason: dto.reason, version_id: question.currentPublishedVersionId },
        },
        tx,
      );
    });
    return { data: { question_id: questionId, status: "APPROVED" } };
  }

  async approvalQueue() {
    return {
      data: await this.prisma.questionBankVersion.findMany({
        where: { status: "UNDER_REVIEW", reviewStatus: "APPROVED", approvalStatus: "PENDING", question: { deletedAt: null } },
        include: { question: true, languages: true, classifications: true, reviews: { orderBy: { reviewedAt: "desc" } } },
        orderBy: { updatedAt: "asc" },
      }),
    };
  }

  /** Records an approval decision while preventing authors from approving their own work. */
  async approve(questionId: string, dto: ApprovalDto, actor: InternalPrincipal, requestId: string) {
    const version = await this.approvableVersion(questionId, dto.version_id);
    if (version.createdBy === actor.id)
      throw new ConflictException({ code: "QUESTION_SELF_APPROVAL_NOT_ALLOWED", message: "A creator cannot approve their own question." });
    await this.prisma.$transaction(async (tx) => {
      await tx.questionBankApproval.create({
        data: { questionVersionId: version.id, approverUserId: actor.id, decision: "APPROVED", comments: dto.comments ?? null },
      });
      await tx.questionBankVersion.update({
        where: { id: version.id },
        data: { status: "APPROVED", approvalStatus: "APPROVED", updatedBy: actor.id },
      });
      await tx.questionBankQuestion.update({
        where: { id: questionId },
        data: { status: "APPROVED", updatedBy: actor.id, rowVersion: { increment: 1 } },
      });
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: AuditAction.QUESTION_APPROVED,
          resourceType: "question_version",
          resourceId: version.id,
          requestId,
          result: "SUCCESS",
          metadata: { question_id: questionId, comments: dto.comments ?? null },
        },
        tx,
      );
    });
    return { data: { question_id: questionId, version_id: version.id, status: "APPROVED" } };
  }

  async returnForChanges(questionId: string, dto: ReturnForChangesDto, actor: InternalPrincipal, requestId: string) {
    const version = await this.approvableVersion(questionId, dto.version_id);
    await this.prisma.$transaction(async (tx) => {
      await tx.questionBankApproval.create({
        data: { questionVersionId: version.id, approverUserId: actor.id, decision: "RETURNED_FOR_CHANGES", comments: dto.comments },
      });
      await tx.questionBankVersion.update({
        where: { id: version.id },
        data: { status: "CHANGES_REQUESTED", approvalStatus: "RETURNED_FOR_CHANGES", updatedBy: actor.id },
      });
      await tx.questionBankQuestion.update({
        where: { id: questionId },
        data: { status: "CHANGES_REQUESTED", updatedBy: actor.id, rowVersion: { increment: 1 } },
      });
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: AuditAction.QUESTION_RETURNED_FOR_CHANGES,
          resourceType: "question_version",
          resourceId: version.id,
          requestId,
          result: "SUCCESS",
          metadata: { question_id: questionId, comments: dto.comments },
        },
        tx,
      );
    });
    return { data: { question_id: questionId, version_id: version.id, status: "CHANGES_REQUESTED" } };
  }

  async publicationQueue() {
    return {
      data: await this.prisma.questionBankVersion.findMany({
        where: { status: "APPROVED", approvalStatus: "APPROVED", question: { deletedAt: null } },
        include: { question: true, languages: true, classifications: true, approvals: { orderBy: { decidedAt: "desc" } } },
        orderBy: { updatedAt: "asc" },
      }),
    };
  }

  async lifecycleList(status: "PUBLISHED" | "SCHEDULED" | "RETIRED") {
    return {
      data: await this.prisma.questionBankQuestion.findMany({
        where: { status, deletedAt: null },
        include: {
          versions: { where: { status }, include: { languages: true, classifications: true } },
          publications: { orderBy: { createdAt: "desc" }, take: 1 },
        },
        orderBy: { updatedAt: "desc" },
      }),
    };
  }

  /** Publishes an approved immutable version as the question's current published version. */
  async publish(questionId: string, dto: PublishQuestionDto, actor: InternalPrincipal, requestId: string) {
    const version = await this.publishableVersion(questionId, dto.version_id);
    await this.ensureNoActivePublication(questionId);
    const now = new Date();
    await this.prisma.$transaction(async (tx) => {
      await tx.questionBankPublication.create({
        data: { questionId, questionVersionId: version.id, publicationStatus: "PUBLISHED", publishedByUserId: actor.id, publishedAt: now },
      });
      await tx.questionBankVersion.update({ where: { id: version.id }, data: { status: "PUBLISHED", updatedBy: actor.id } });
      await tx.questionBankQuestion.update({
        where: { id: questionId },
        data: { status: "PUBLISHED", currentPublishedVersionId: version.id, updatedBy: actor.id, rowVersion: { increment: 1 } },
      });
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: AuditAction.QUESTION_PUBLISHED,
          resourceType: "question_version",
          resourceId: version.id,
          requestId,
          result: "SUCCESS",
          metadata: { question_id: questionId, comments: dto.comments ?? null },
        },
        tx,
      );
    });
    return { data: { question_id: questionId, version_id: version.id, status: "PUBLISHED", published_at: now } };
  }

  async schedule(questionId: string, dto: SchedulePublicationDto, actor: InternalPrincipal, requestId: string) {
    const version = await this.publishableVersion(questionId, dto.version_id);
    const publishAt = new Date(dto.publish_at);
    if (publishAt <= new Date())
      throw new UnprocessableEntityException({ code: "QUESTION_NOT_PUBLISHABLE", message: "Scheduled publication must be in the future." });
    await this.ensureNoActivePublication(questionId);
    await this.prisma.$transaction(async (tx) => {
      await tx.questionBankPublication.create({
        data: {
          questionId,
          questionVersionId: version.id,
          publicationStatus: "SCHEDULED",
          publishedByUserId: actor.id,
          scheduledAt: publishAt,
        },
      });
      await tx.questionBankVersion.update({ where: { id: version.id }, data: { status: "SCHEDULED", updatedBy: actor.id } });
      await tx.questionBankQuestion.update({
        where: { id: questionId },
        data: { status: "SCHEDULED", updatedBy: actor.id, rowVersion: { increment: 1 } },
      });
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: AuditAction.QUESTION_SCHEDULED,
          resourceType: "question_version",
          resourceId: version.id,
          requestId,
          result: "SUCCESS",
          metadata: { question_id: questionId, scheduled_at: publishAt.toISOString(), timezone: dto.timezone },
        },
        tx,
      );
    });
    return { data: { question_id: questionId, version_id: version.id, status: "SCHEDULED", scheduled_at: publishAt } };
  }

  async cancelSchedule(questionId: string, dto: CancelScheduleDto, actor: InternalPrincipal, requestId: string) {
    const scheduled = await this.prisma.questionBankPublication.findFirst({
      where: { questionId, publicationStatus: "SCHEDULED" },
      orderBy: { createdAt: "desc" },
    });
    if (!scheduled) throw new NotFoundException({ code: "QUESTION_NOT_FOUND", message: "No scheduled publication was found." });
    await this.prisma.$transaction(async (tx) => {
      await tx.questionBankPublication.update({
        where: { id: scheduled.id },
        data: { publicationStatus: "CANCELLED", cancelledAt: new Date(), cancellationReason: dto.comments ?? null },
      });
      await tx.questionBankVersion.update({
        where: { id: scheduled.questionVersionId },
        data: { status: "APPROVED", updatedBy: actor.id },
      });
      await tx.questionBankQuestion.update({
        where: { id: questionId },
        data: { status: "APPROVED", updatedBy: actor.id, rowVersion: { increment: 1 } },
      });
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: AuditAction.QUESTION_SCHEDULE_CANCELLED,
          resourceType: "question_publication",
          resourceId: scheduled.id,
          requestId,
          result: "SUCCESS",
          metadata: { question_id: questionId, comments: dto.comments ?? null },
        },
        tx,
      );
    });
    return { data: { question_id: questionId, status: "APPROVED" } };
  }

  async unpublish(questionId: string, dto: UnpublishDto, actor: InternalPrincipal, requestId: string) {
    const published = await this.prisma.questionBankPublication.findFirst({
      where: { questionId, publicationStatus: "PUBLISHED" },
      orderBy: { publishedAt: "desc" },
    });
    if (!published) throw new NotFoundException({ code: "QUESTION_NOT_FOUND", message: "No published question was found." });
    await this.prisma.$transaction(async (tx) => {
      await tx.questionBankPublication.update({
        where: { id: published.id },
        data: { publicationStatus: "UNPUBLISHED", cancelledAt: new Date(), cancellationReason: dto.reason },
      });
      await tx.questionBankVersion.update({
        where: { id: published.questionVersionId },
        data: { status: "APPROVED", updatedBy: actor.id },
      });
      await tx.questionBankQuestion.update({
        where: { id: questionId },
        data: { status: "APPROVED", currentPublishedVersionId: null, updatedBy: actor.id, rowVersion: { increment: 1 } },
      });
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: AuditAction.QUESTION_UNPUBLISHED,
          resourceType: "question_publication",
          resourceId: published.id,
          requestId,
          result: "SUCCESS",
          metadata: { question_id: questionId, reason: dto.reason },
        },
        tx,
      );
    });
    return { data: { question_id: questionId, status: "APPROVED" } };
  }

  async reviewQueue() {
    return {
      data: await this.prisma.questionBankVersion.findMany({
        where: { status: { in: ["SUBMITTED", "UNDER_REVIEW"] }, reviewStatus: "PENDING", question: { deletedAt: null } },
        include: { question: true, languages: { orderBy: { languageCode: "asc" } }, classifications: true },
        orderBy: { updatedAt: "asc" },
      }),
    };
  }

  async assignReviewer(questionId: string, dto: AssignReviewerDto, actor: InternalPrincipal, requestId: string) {
    const [version, reviewer] = await Promise.all([
      this.reviewableVersion(questionId, dto.version_id),
      this.activeUser(dto.reviewer_user_id),
    ]);
    if (!version.workflowReferenceId)
      throw new ConflictException({ code: "WORKFLOW_REFERENCE_MISSING", message: "The M3 workflow reference is missing." });
    await this.m3Workflow.assignReviewer(version.workflowReferenceId, reviewer.id);
    const result = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.questionBankVersion.update({
        where: { id: version.id },
        data: { assignedReviewerId: reviewer.id, status: "UNDER_REVIEW", updatedBy: actor.id },
      });
      await tx.questionBankQuestion.update({
        where: { id: questionId },
        data: { status: "UNDER_REVIEW", updatedBy: actor.id, rowVersion: { increment: 1 } },
      });
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: AuditAction.QUESTION_REVIEW_ASSIGNED,
          resourceType: "question_version",
          resourceId: version.id,
          requestId,
          result: "SUCCESS",
          metadata: { question_id: questionId, reviewer_user_id: reviewer.id, comments: dto.comments ?? null },
        },
        tx,
      );
      return updated;
    });
    return { data: { question_id: questionId, version_id: result.id, reviewer_user_id: result.assignedReviewerId, status: result.status } };
  }

  async claimReview(questionId: string, dto: ClaimReviewDto, actor: InternalPrincipal, requestId: string) {
    const version = await this.reviewableVersion(questionId, dto.version_id);
    if (version.assignedReviewerId && version.assignedReviewerId !== actor.id)
      throw new ConflictException({ code: "QUESTION_REVIEW_NOT_ALLOWED", message: "This question is assigned to another reviewer." });
    const result = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.questionBankVersion.update({
        where: { id: version.id },
        data: { assignedReviewerId: actor.id, status: "UNDER_REVIEW", updatedBy: actor.id },
      });
      await tx.questionBankQuestion.update({
        where: { id: questionId },
        data: { status: "UNDER_REVIEW", updatedBy: actor.id, rowVersion: { increment: 1 } },
      });
      await this.audit.record(
        {
          actorUserId: actor.id,
          action: AuditAction.QUESTION_REVIEW_CLAIMED,
          resourceType: "question_version",
          resourceId: version.id,
          requestId,
          result: "SUCCESS",
          metadata: { question_id: questionId },
        },
        tx,
      );
      return updated;
    });
    return { data: { question_id: questionId, version_id: result.id, reviewer_user_id: result.assignedReviewerId, status: result.status } };
  }

  async review(questionId: string, dto: ReviewDecisionDto, actor: InternalPrincipal, requestId: string) {
    if ((dto.decision === "REQUEST_CHANGES" || dto.decision === "REJECT") && !dto.comments)
      throw new UnprocessableEntityException({
        code: "QUESTION_REVIEW_COMMENT_REQUIRED",
        message: "Comments are required when changes are requested or a question is rejected.",
      });
    return this.recordReviewDecision(questionId, dto.version_id, dto.decision, dto.comments, actor, requestId);
  }

  async requestReviewChanges(questionId: string, dto: ReviewActionDto, actor: InternalPrincipal, requestId: string) {
    return this.recordReviewDecision(questionId, dto.version_id, "REQUEST_CHANGES", dto.comments, actor, requestId);
  }

  async rejectReview(questionId: string, dto: ReviewActionDto, actor: InternalPrincipal, requestId: string) {
    return this.recordReviewDecision(questionId, dto.version_id, "REJECT", dto.comments, actor, requestId);
  }

  async reviewHistory(questionId: string, versionId?: string) {
    await this.question(questionId);
    return {
      data: await this.prisma.questionBankReview.findMany({
        where: { version: { questionId }, ...(versionId ? { questionVersionId: versionId } : {}) },
        orderBy: { reviewedAt: "desc" },
      }),
    };
  }

  private validateSubmittable(version: {
    defaultLanguage: string;
    languages: { languageCode: string; options: unknown }[];
    classifications: unknown[];
    questionType: string;
  }) {
    if (!version.languages.length || !version.classifications.length)
      throw new UnprocessableEntityException({
        code: "QUESTION_NOT_PUBLISHABLE",
        message: "A question requires language content and classification before submission.",
      });
    if (!version.languages.some((language) => language.languageCode === version.defaultLanguage))
      throw new UnprocessableEntityException({
        code: "QUESTION_INVALID_LANGUAGE",
        message: "The default language variant is missing.",
      });
    if (
      ["MCQ_SINGLE", "MCQ_MULTIPLE"].includes(version.questionType) &&
      version.languages.some((language) => !Array.isArray(language.options) || language.options.length < 2)
    )
      throw new UnprocessableEntityException({
        code: "QUESTION_INVALID_OPTIONS",
        message: "Multiple-choice questions require at least two options in every language variant.",
      });
  }
  private async recordReviewDecision(
    questionId: string,
    versionId: string,
    decision: ReviewDecision,
    comments: string | undefined,
    actor: InternalPrincipal,
    requestId: string,
  ) {
    const version = await this.reviewableVersion(questionId, versionId);
    if (version.assignedReviewerId && version.assignedReviewerId !== actor.id)
      throw new ConflictException({ code: "QUESTION_REVIEW_NOT_ALLOWED", message: "This question is assigned to another reviewer." });
    const result = await this.prisma.$transaction(async (tx) => {
      const nextStatus = decision === "REQUEST_CHANGES" ? "CHANGES_REQUESTED" : decision === "REJECT" ? "REJECTED" : "UNDER_REVIEW";
      const reviewStatus = decision === "APPROVE_REVIEW" ? "APPROVED" : decision === "REQUEST_CHANGES" ? "CHANGES_REQUESTED" : "REJECTED";
      const review = await tx.questionBankReview.create({
        data: { questionVersionId: version.id, reviewerUserId: actor.id, decision, comments: comments ?? null },
      });
      if (version.workflowReferenceId)
        await this.m3Workflow.decision(
          version.workflowReferenceId,
          decision === "APPROVE_REVIEW" ? "APPROVED" : (nextStatus as "CHANGES_REQUESTED" | "REJECTED"),
        );
      await tx.questionBankVersion.update({
        where: { id: version.id },
        data: { status: nextStatus, reviewStatus, assignedReviewerId: actor.id, updatedBy: actor.id },
      });
      await tx.questionBankQuestion.update({
        where: { id: questionId },
        data: { ...(decision === "APPROVE_REVIEW" ? {} : { status: nextStatus }), updatedBy: actor.id, rowVersion: { increment: 1 } },
      });
      await this.audit.record(
        {
          actorUserId: actor.id,
          action:
            decision === "APPROVE_REVIEW"
              ? AuditAction.QUESTION_REVIEWED
              : decision === "REQUEST_CHANGES"
                ? AuditAction.QUESTION_CHANGES_REQUESTED
                : AuditAction.QUESTION_REJECTED,
          resourceType: "question_version",
          resourceId: version.id,
          requestId,
          result: "SUCCESS",
          metadata: { question_id: questionId, decision, comments: comments ?? null },
        },
        tx,
      );
      return review;
    });
    return { data: result };
  }
  private async reviewableVersion(questionId: string, versionId: string) {
    const version = await this.prisma.questionBankVersion.findFirst({
      where: {
        id: versionId,
        questionId,
        status: { in: ["SUBMITTED", "UNDER_REVIEW"] },
        reviewStatus: "PENDING",
        question: { deletedAt: null },
      },
    });
    if (!version)
      throw new ConflictException({ code: "QUESTION_REVIEW_NOT_ALLOWED", message: "The question version is not available for review." });
    return version;
  }
  private async activeUser(userId: string) {
    const user = await this.prisma.user.findFirst({ where: { id: userId, status: "ACTIVE" } });
    if (!user) throw new NotFoundException({ code: "REVIEWER_NOT_FOUND", message: "The reviewer was not found or is not active." });
    return user;
  }
  private async version(questionId: string, versionId: string, statuses: string[]) {
    const version = await this.prisma.questionBankVersion.findFirst({
      where: { id: versionId, questionId, status: { in: statuses }, question: { deletedAt: null } },
      include: { languages: true, classifications: true },
    });
    if (!version)
      throw new ConflictException({
        code: "QUESTION_NOT_SUBMITTED",
        message: "The question version is not eligible for this workflow action.",
      });
    return version;
  }
  private async approvableVersion(questionId: string, versionId: string) {
    const version = await this.prisma.questionBankVersion.findFirst({
      where: {
        id: versionId,
        questionId,
        status: "UNDER_REVIEW",
        reviewStatus: "APPROVED",
        approvalStatus: "PENDING",
        question: { deletedAt: null },
      },
    });
    if (!version)
      throw new ConflictException({ code: "QUESTION_APPROVAL_NOT_ALLOWED", message: "The question version is not eligible for approval." });
    return version;
  }
  private async publishableVersion(questionId: string, versionId: string) {
    const version = await this.prisma.questionBankVersion.findFirst({
      where: { id: versionId, questionId, status: "APPROVED", approvalStatus: "APPROVED", question: { deletedAt: null } },
    });
    if (!version)
      throw new ConflictException({ code: "QUESTION_NOT_APPROVED", message: "Only an approved question version can be published." });
    return version;
  }
  private async ensureNoActivePublication(questionId: string) {
    if (
      await this.prisma.questionBankPublication.findFirst({ where: { questionId, publicationStatus: { in: ["SCHEDULED", "PUBLISHED"] } } })
    )
      throw new ConflictException({ code: "QUESTION_ALREADY_PUBLISHED", message: "The question already has an active publication." });
  }
  private async question(id: string) {
    const question = await this.prisma.questionBankQuestion.findFirst({ where: { id, deletedAt: null } });
    if (!question) throw new NotFoundException({ code: "QUESTION_NOT_FOUND", message: "The question was not found." });
    return question;
  }
}
