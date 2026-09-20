import { Module } from "@nestjs/common";
import { SpikeService } from "./spike.service.js";

@Module({ providers: [SpikeService], exports: [SpikeService] })
export class SpikeModule {}

