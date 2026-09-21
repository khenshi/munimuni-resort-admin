import { describe, expect, it } from "vitest";
import {
  buildGeneratedUnitPreview,
  suggestUnitCodePrefix,
} from "@/lib/accommodations/unit-provisioning";

describe("accommodation unit provisioning helpers", () => {
  it("suggests a normalized backend-compatible prefix", () => {
    expect(suggestUnitCodePrefix("  Séaside Family Villa  ")).toBe(
      "SEASIDE-FAMILY-VILLA",
    );
    expect(suggestUnitCodePrefix("***")).toBe("UNIT");
  });

  it("previews creation numbering", () => {
    expect(
      buildGeneratedUnitPreview({
        name: "Seaside",
        codePrefix: "seaside",
        startSequence: 1,
        count: 3,
      }),
    ).toEqual([
      { code: "SEASIDE-01", name: "Seaside 1" },
      { code: "SEASIDE-02", name: "Seaside 2" },
      { code: "SEASIDE-03", name: "Seaside 3" },
    ]);
  });

  it("previews only the additional edit-time units", () => {
    expect(
      buildGeneratedUnitPreview({
        name: "Seaside",
        codePrefix: "SEASIDE",
        startSequence: 4,
        count: 2,
      }),
    ).toEqual([
      { code: "SEASIDE-04", name: "Seaside 4" },
      { code: "SEASIDE-05", name: "Seaside 5" },
    ]);
  });
});
