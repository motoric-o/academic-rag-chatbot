/**
 * Section text from the bundled handbook, used when the server cannot be reached.
 *
 * Owner: Member D.
 */

import { getRealHandbookSection, toSectionDetailResponse } from "./documentIndex";
import type { SectionDetailResponse } from "./types";

export function getRealSectionDetail(sectionId: string): SectionDetailResponse | null {
  const sec = getRealHandbookSection(sectionId);
  return sec ? toSectionDetailResponse(sec) : null;
}
