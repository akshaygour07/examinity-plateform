import { Injectable } from "@nestjs/common";
import { PrismaService } from "../../database/prisma.service";

/** Aggregates question-bank volume, lifecycle, and quality indicators. */
@Injectable()
export class QuestionAnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  async overview() {
    const [totalQuestions, totalVersions, totalLanguageVariants, lifecycle] = await Promise.all([
      this.prisma.questionBankQuestion.count({ where: { deletedAt: null } }),
      this.prisma.questionBankVersion.count({ where: { question: { deletedAt: null } } }),
      this.prisma.questionBankLanguage.count({ where: { version: { question: { deletedAt: null } } } }),
      this.prisma.questionBankQuestion.groupBy({ by: ["status"], where: { deletedAt: null }, _count: { _all: true } }),
    ]);

    return {
      data: {
        total_questions: totalQuestions,
        total_versions: totalVersions,
        total_language_variants: totalLanguageVariants,
        lifecycle: this.toMetrics(lifecycle, "status", "question_count"),
      },
    };
  }

  async byExam() {
    return {
      data: this.toMetrics(
        await this.prisma.questionBankClassification.groupBy({ by: ["examId"], where: this.classificationWhere(), _count: { _all: true } }),
        "examId",
        "question_version_count",
      ),
    };
  }

  async bySubject() {
    return {
      data: this.toMetrics(
        await this.prisma.questionBankClassification.groupBy({
          by: ["subjectId"],
          where: this.classificationWhere(),
          _count: { _all: true },
        }),
        "subjectId",
        "question_version_count",
      ),
    };
  }

  async byTopic() {
    return {
      data: this.toMetrics(
        await this.prisma.questionBankClassification.groupBy({
          by: ["topicId"],
          where: this.classificationWhere(),
          _count: { _all: true },
        }),
        "topicId",
        "question_version_count",
      ),
    };
  }

  async byType() {
    return {
      data: this.toMetrics(
        await this.prisma.questionBankVersion.groupBy({
          by: ["questionType"],
          where: { question: { deletedAt: null } },
          _count: { _all: true },
        }),
        "questionType",
        "question_version_count",
      ),
    };
  }

  async byDifficulty() {
    return {
      data: this.toMetrics(
        await this.prisma.questionBankVersion.groupBy({
          by: ["difficulty"],
          where: { question: { deletedAt: null } },
          _count: { _all: true },
        }),
        "difficulty",
        "question_version_count",
      ),
    };
  }

  async byLanguage() {
    return {
      data: this.toMetrics(
        await this.prisma.questionBankLanguage.groupBy({
          by: ["languageCode"],
          where: { version: { question: { deletedAt: null } } },
          _count: { _all: true },
        }),
        "languageCode",
        "language_variant_count",
      ),
    };
  }

  async lifecycle() {
    return {
      data: this.toMetrics(
        await this.prisma.questionBankQuestion.groupBy({ by: ["status"], where: { deletedAt: null }, _count: { _all: true } }),
        "status",
        "question_count",
      ),
    };
  }

  async dashboard() {
    const [overview, pendingReviews, importJobs] = await Promise.all([
      this.overview(),
      this.prisma.questionBankVersion.count({
        where: { status: { in: ["SUBMITTED", "UNDER_REVIEW"] }, reviewStatus: "PENDING", question: { deletedAt: null } },
      }),
      this.prisma.questionBankImportJob.groupBy({ by: ["status"], _count: { _all: true } }),
    ]);
    return {
      data: {
        ...overview.data,
        pending_reviews: pendingReviews,
        import_jobs: this.toMetrics(importJobs, "status", "job_count"),
      },
    };
  }

  private classificationWhere() {
    return { version: { question: { deletedAt: null } } };
  }

  private toMetrics<T extends Record<string, unknown>>(rows: (T & { _count: { _all: number } })[], key: keyof T, countName: string) {
    return rows
      .map((row) => ({ [this.toSnakeCase(String(key))]: row[key], [countName]: row._count._all }))
      .sort((left, right) => Number(right[countName]) - Number(left[countName]));
  }

  private toSnakeCase(value: string) {
    return value.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
  }
}
