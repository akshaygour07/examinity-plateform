import { Injectable, UnprocessableEntityException } from "@nestjs/common";
import { PrismaService } from "../../database/prisma.service";
import { MediaService } from "../../media/media.service";

/** M4 stores stable M1 media IDs and only accepts completed, available assets. */
@Injectable()
export class M1MediaAdapter {
  constructor(
    private readonly prisma: PrismaService,
    private readonly media: MediaService,
  ) {}

  async requireAvailable(id: string) {
    const asset = await this.prisma.mediaAsset.findFirst({ where: { id, status: "AVAILABLE" } });
    if (!asset)
      throw new UnprocessableEntityException({
        code: "QUESTION_MEDIA_NOT_READY",
        message: "The referenced M1 media asset is unavailable.",
      });
    return asset;
  }
  readImportFile(id: string) {
    return this.media.readAvailableBytes(id);
  }
}
