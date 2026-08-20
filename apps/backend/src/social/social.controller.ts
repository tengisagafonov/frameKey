import { Body, Controller, Delete, Param, Patch, Post } from "@nestjs/common";
import { SocialService } from "./social.service";

@Controller("social/:assetId")
export class SocialController {
  constructor(private readonly social: SocialService) {}

  @Post("reorder")
  reorder(
    @Param("assetId") id: string,
    @Body() body: { from: number; to: number },
  ) {
    return { state: this.social.reorderSlides(id, body.from, body.to) };
  }

  @Delete("slides/:slideId")
  removeSlide(@Param("assetId") id: string, @Param("slideId") slideId: string) {
    return { state: this.social.removeSlide(id, slideId) };
  }

  @Patch("slides/:slideId")
  updateSlide(
    @Param("assetId") id: string,
    @Param("slideId") slideId: string,
    @Body() patch: { headline?: string; subline?: string; photoId?: string },
  ) {
    return { state: this.social.updateSlide(id, slideId, patch) };
  }

  @Post("retry")
  retry(@Param("assetId") id: string) {
    return { state: this.social.retry(id) };
  }
}
