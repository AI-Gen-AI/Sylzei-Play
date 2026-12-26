// Presentation only: read diagnostics produced by the existing R1 evaluator.
// These prompts describe a check, never a piece, answer, position or target direction.
const checks:readonly (readonly [string,string])[]=[
 ['CORRUPTED_SHARD_NOT_REMOVED','Retira el cristal discordante antes de comprobar el equilibrio.'],
 ['DISCORDANT_PIECE_NOT_IDENTIFIED','Has encontrado el sello equilibrado. Señala también la pieza desplazada.'],
 ['SELECTED_ASYMMETRIC_OR_TRANSLATED_SEAL','Comprueba si cada par está a la misma altura y distancia del eje. Una figura trasladada no es un reflejo.'],
 ['MISSED_VALID_SYMMETRIC_SEAL','Compara los sellos usando el eje como espejo. No basta con que las figuras se parezcan.'],
 ['ORIENTATION_MISMATCH','Revisa la dirección de las piezas que ya forman una pareja. El espejo invierte la dirección perpendicular al eje.'],
 ['PIECE_KIND_MISMATCH','Compara el tipo de cada fragmento con el de su pareja. El reflejo conserva el tipo.'],
 ['MISSING_REFLECTED_PIECE','Busca una pieza fija que aún no tenga pareja a la misma altura y distancia del eje.'],
 ['EXTRANEOUS_PIECE_PRESENT','Busca una pieza en el lado de trabajo que no tenga su pareja fija.'],
 ['OVERLAPS_LOCKED_REFERENCE','Trabaja en las casillas libres sin cubrir una pieza fija.'],
];
export function maxCorrection(codes:readonly string[]){return checks.find(([code])=>codes.includes(code))?.[1];}
export function maxConceptHint(concept:string,codes:readonly string[]){
 const correction=maxCorrection(codes);
 return correction?concept+" "+correction:concept;
}
