import { Injectable } from "@nestjs/common";

@Injectable()
export class SpikeService {
  health(): Readonly<{ status: "PASS"; scope: "technical-harness" }> {
    return { status: "PASS", scope: "technical-harness" };
  }
}

