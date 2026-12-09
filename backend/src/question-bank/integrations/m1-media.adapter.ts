import { Injectable, UnprocessableEntityException } from "@nestjs/common";
import { PrismaService } from "../../database/prisma.service";

/** M4 stores stable M1 media IDs and only accepts completed, available assets. */
@Injectable()
export class M1MediaAdapter {
  constructor(private readonly prisma: PrismaService) {}

  async requireAvailable(id: string) {
    const asset = await this.prisma.mediaAsset.findFirst({ where: { id, status: "AVAILABLE" } });
    if (!asset)
      throw new UnprocessableEntityException({
        code: "QUESTION_MEDIA_NOT_READY",
        message: "The referenced M1 media asset is unavailable.",
      });
    return asset;
  }
}
