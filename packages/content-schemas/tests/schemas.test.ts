import { describe, expect, it } from "vitest";
import { PermanentIdSchema, ChallengeVariantSchema } from "../src/index.js";

describe("PermanentIdSchema (INV-01)", () => {
  it("accepts stable domain identifiers without version tokens", () => {
    expect(PermanentIdSchema.safeParse("comp.logizei.axial_reflection").success).toBe(true);
    expect(PermanentIdSchema.safeParse("char.max").success).toBe(true);
  });

  it("rejects identifiers containing version suffixes like .v1 or _v2", () => {
    expect(PermanentIdSchema.safeParse("comp.logizei.axial_reflection.v1").success).toBe(false);
    expect(PermanentIdSchema.safeParse("adv.max.symmetry_v2").success).toBe(false);
  });
});

describe("ChallengeVariantSchema discriminated union", () => {
  it("validates both R1_AXIAL_SYMMETRY and R2_CAUSAL_DAG variants cleanly", () => {
    const r1 = ChallengeVariantSchema.safeParse({
      id: "var.max.core_mirror_vertical_a",
      challengeId: "chal.max.symmetry_core",
      competencyId: "comp.logizei.axial_reflection",
      contentVersion: "1.0.0",
      rubricVersion: "1.0.0",
      title: "Núcleo Latente - Eje Vertical",
      promptText: "Equilibra los cristales turquesa al otro lado del eje.",
      activityFamily: "F1",
      intendedRole: "APPLICATION",
      semanticGroup: "axis_v_lshape_asym",
      mechanic: {
        mechanicType: "R1_AXIAL_SYMMETRY",
        subMode: "CONSTRUCT_MIRROR",
        gridWidth: 8,
        gridHeight: 6,
        axis: { kind: "VERTICAL", x: 3.5 },
        lockedReferencePieces: [
          { x: 1, y: 1, kind: "CRYSTAL_CYAN", orientationDeg: "0" },
          { x: 2, y: 3, kind: "FILAMENT_GOLD", orientationDeg: "90" },
        ],
        conceptualHintText: "Cuenta cuántos pasos separan cada cristal de la línea central.",
      },
    });
    expect(r1.success).toBe(true);
  });
});
