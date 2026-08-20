import { Global, Module } from "@nestjs/common";
import { DbService } from "./db.service";

@Global()
@Module({
  // A factory keeps the optional dataDir constructor argument out of DI's
  // hands (it would otherwise try to inject a String).
  providers: [{ provide: DbService, useFactory: () => new DbService() }],
  exports: [DbService],
})
export class DbModule {}
