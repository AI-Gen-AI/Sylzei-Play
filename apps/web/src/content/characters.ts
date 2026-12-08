export interface CharacterForm {
  displayName: string;
  sheetCode: string;
  assetPath: string;
}

export interface CharacterProfile {
  id: string;
  name: string;
  specialty: string;
  accent: "primary" | "accent";
  traits: readonly string[];
  forms: readonly [CharacterForm, ...CharacterForm[]];
}

export const CHARACTERS: readonly CharacterProfile[] = [
  {
    id: "max",
    name: "Max",
    specialty: "Logizei",
    accent: "primary",
    traits: ["Pelaje dorado y crema", "Ojos ámbar", "Cola espiral áurea"],
    forms: [
      {
        displayName: "I. Explorador",
        sheetCode: "SYL-MAX-05",
        assetPath: "/assets/characters/SYL-MAX-05.webp",
      },
      {
        displayName: "II. Aprendiz",
        sheetCode: "SYL-MAX-06",
        assetPath: "/assets/characters/SYL-MAX-06.webp",
      },
    ],
  },
  {
    id: "nova",
    name: "Nova",
    specialty: "Techzei",
    accent: "accent",
    traits: ["Pelaje blanco/crema", "Ojos turquesa", "Cola de cometa digital"],
    forms: [
      {
        displayName: "Primera forma (concepto)",
        sheetCode: "SYL-NOVA-CONCEPT-V1",
        assetPath: "/assets/characters/NOVA-EXPLORER.webp",
      },
    ],
  },
];
