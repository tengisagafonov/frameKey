import { Body, Controller, Param, Post } from "@nestjs/common";
import { CopyService } from "./copy.service";

@Controller("copy/:assetId")
export class CopyController {
  constructor(private readonly copy: CopyService) {}

  @Post("select")
  select(@Param("assetId") id: string, @Body() body: { variantId: string }) {
    return { state: this.copy.selectVariant(id, body.variantId) };
  }

  @Post("text")
  text(
    @Param("assetId") id: string,
    @Body() body: { text: string; reason: string },
  ) {
    return { state: this.copy.updateText(id, body.text, body.reason) };
  }

  @Post("restore")
  restore(@Param("assetId") id: string, @Body() body: { index: number }) {
    return { state: this.copy.restoreVersion(id, body.index) };
  }

  @Post("regenerate")
  async regenerate(@Param("assetId") id: string) {
    return { state: await this.copy.regenerate(id) };
  }
}
