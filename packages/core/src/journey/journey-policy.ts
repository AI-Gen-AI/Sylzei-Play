import { JourneyPolicySchema } from "@sylzei/content-schemas";

/**
 * Valores de partida, para ajustar con la prueba de 5–8 niños. Los mínimos dejan margen a
 * quien usa pistas o acepta la respuesta fácil: lo comprueba «se alcanza jugando de verdad».
 * Solo está fijado el paso a la forma II; III, IV y V se añaden aquí cuando haya datos, sin
 * tocar el motor.
 */
export const JOURNEY_POLICY = JourneyPolicySchema.parse({
  id: "pol.journey.points",
  policyVersion: "1.0.0",
  status: "PROVISIONAL",
  award: {
    DISCOVER: { syl: 5, zei: 0, syn: 0 },
    RECOGNIZE: { syl: 10, zei: 0, syn: 0 },
    BUILD: { syl: 5, zei: 20, syn: 0 },
    REPAIR: { syl: 10, zei: 20, syn: 0 },
    // Max con Nova no es Syn: Syn une a un humano con su Sylzei.
    JOINT_MISSION: { syl: 5, zei: 20, syn: 0 },
    TEACH: { syl: 5, zei: 0, syn: 10 },
    BRING_HOME: { syl: 0, zei: 0, syn: 5 },
  },
  song: { syl: 3, sylHard: 6, hardFrom: 6, zeiBase: 4, zeiPerLevel: 2 },
  share: { A0: 1, A1: 0.6, A2: 0.2 },
  forms: [{ toFormTier: 2, minSyl: 70, minZei: 100, minTotal: 195 }],
});
