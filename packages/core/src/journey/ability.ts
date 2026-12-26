import type { FormTier, Hero } from "@sylzei/content-schemas";

export interface Ability {
  id: "TECH_SCAN" | "PATTERN_LOGIC";
  /** Sitios del mapa que deja de tapar la niebla. */
  opens: readonly string[];
}
/** Nova ve por dentro las máquinas; Max ve dónde se dobla y se repite un dibujo. */
const FORM_II: Readonly<Record<Hero, Ability>> = {
  nova: { id: "TECH_SCAN", opens: ["techdomo"] },
  max: { id: "PATTERN_LOGIC", opens: ["techdomo"] },
};

/** Sale siempre de la forma guardada: no hay un permiso aparte que se pueda perder o desajustar. */
export function abilityOf(hero: Hero, formTier: FormTier): Ability | null {
  return formTier >= 2 ? FORM_II[hero] : null;
}
