import { AiExtractedData, Platform } from 'shared';

export const AI_VISION_PORT = Symbol('AI_VISION_PORT');

export interface AnalyzeLivestreamPortInput {
  userId?: string;
  inLiveBuffer: Buffer;
  inLiveMimeType: string;
  summaryBuffer: Buffer;
  summaryMimeType: string;
  declaredPlatform: Platform;
  projectKeywords: string[];
  mockScenario?: string;
  referenceTime?: Date;
}

export interface AiVisionPort {
  analyzeLivestreamProofs(
    input: AnalyzeLivestreamPortInput,
  ): Promise<AiExtractedData>;
}
