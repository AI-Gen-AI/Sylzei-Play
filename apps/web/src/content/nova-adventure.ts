import {AdventureSchema,ChallengeVariantSchema,CausalDagParamsSchema,type CausalDagParams} from "@sylzei/content-schemas";
import {evaluateCausalDagR2} from "@sylzei/core";

// DP-01: versioned internal content, without an approved mastery/evolution policy.
export const NOVA_CONTENT_VERSION="0.1.0";
export const NOVA_RUBRIC_VERSION="1.0.0";
export const NOVA_POLICY_STATUS="NARRATIVE_ONLY_PENDING_REVIEW";
export const NOVA_COMPETENCY_ID="comp.techzei.causal_dependencies";
const initial=CausalDagParamsSchema.parse({
 mechanicType:"R2_CAUSAL_DAG",
 nodes:[{id:"stabilize_core",label:"Estabilizar núcleo"},{id:"channel_a",label:"Abrir canal A"},{id:"channel_b",label:"Abrir canal B"},{id:"calibrate_emitter",label:"Calibrar emisor"}],
 edges:[{fromPrecondition:"stabilize_core",toStep:"channel_a"},{fromPrecondition:"stabilize_core",toStep:"channel_b"},{fromPrecondition:"channel_a",toStep:"calibrate_emitter"},{fromPrecondition:"channel_b",toStep:"calibrate_emitter"}],
 requiredTargetSteps:["stabilize_core","channel_a","channel_b","calibrate_emitter"],forbiddenSteps:[],
 conceptualHintText:"Los canales necesitan que el núcleo esté estable. El emisor necesita ambos canales."
});
// Different graph structure, not merely reordered labels. Candidate for product review.
const transfer=CausalDagParamsSchema.parse({
 mechanicType:"R2_CAUSAL_DAG",
 nodes:[{id:"source",label:"Preparar fuente"},{id:"filter",label:"Ajustar filtro"},{id:"sensor",label:"Verificar sensor"},{id:"terminal",label:"Activar terminal"}],
 edges:[{fromPrecondition:"source",toStep:"filter"},{fromPrecondition:"filter",toStep:"sensor"},{fromPrecondition:"sensor",toStep:"terminal"}],
 requiredTargetSteps:["source","filter","sensor","terminal"],forbiddenSteps:[],
 conceptualHintText:"Cada dispositivo de esta red necesita que el anterior esté preparado."
});
const base={competencyId:NOVA_COMPETENCY_ID,contentVersion:NOVA_CONTENT_VERSION,rubricVersion:NOVA_RUBRIC_VERSION,activityFamily:"F3",isDerivableTemplate:false};
export const NOVA_RELAY_VARIANT=ChallengeVariantSchema.parse({...base,id:"var.nova.relay_initial",challengeId:"chal.nova.relay",title:"Restablece el relé",promptText:"Investiga los dispositivos y restablece la conexión.",intendedRole:"COMPREHENSION",semanticGroup:"nova-diamond-relay",mechanic:initial});
export const NOVA_TRANSFER_CANDIDATE=ChallengeVariantSchema.parse({...base,id:"var.nova.relay_transfer",challengeId:"chal.nova.relay_transfer",title:"Una red diferente",promptText:"Investiga qué necesita cada dispositivo de esta nueva red.",intendedRole:"TRUE_TRANSFER",semanticGroup:"nova-chain-relay",mechanic:transfer});
export const NOVA_ADVENTURE_CANDIDATE=AdventureSchema.parse({
 id:"adv.nova.ciudadela_relay",contentVersion:NOVA_CONTENT_VERSION,title:"El relé de la Ciudadela",protagonistCharacterId:"char.nova",regionId:"region.ciudadela",
 entryNodeId:"N1",closureNodeId:"N4",
 nodes:[
 {id:"N1",nodeKind:"VIDEO_STAGE",title:"Una conexión interrumpida",videoSrc:null,posterSrc:"/assets/environments/SYL-CIU-01_Ciudadela_Central.webp",captionsVttSrc:null,fallbackNarrativeText:"Nova encuentra un relé sin conexión. Investiga qué necesita cada dispositivo.",nextNodeId:"N2"},
 {id:"N2",nodeKind:"CHALLENGE_STAGE",challengeId:NOVA_RELAY_VARIANT.challengeId,competencyId:NOVA_COMPETENCY_ID,variantPoolIds:[NOVA_RELAY_VARIANT.id],nextNodeId:"N3"},
 {id:"N3",nodeKind:"CHALLENGE_STAGE",challengeId:NOVA_TRANSFER_CANDIDATE.challengeId,competencyId:NOVA_COMPETENCY_ID,variantPoolIds:[NOVA_TRANSFER_CANDIDATE.id],nextNodeId:"N4"},
 {id:"N4",nodeKind:"CLOSURE_STAGE",title:"La conexión restaurada",summaryText:"Nova ha restaurado la conexión. La historia puede terminar sin acreditar dominio."}
 ]
});
export const NOVA_RELAY_PARAMS:CausalDagParams=initial;

// Only missing targets may remain in an otherwise valid attempted prefix.
// Never interpret PARTIAL alone as permission to energize a device.
export function evaluateRelayActivation(params:CausalDagParams,previous:string[],id:string){
 const sequence=[...previous,id];
 const evaluation=evaluateCausalDagR2(params,sequence);
 const accepted=evaluation.outcomeBand==="SATISFIED"||
  (evaluation.outcomeBand==="PARTIAL"&&evaluation.diagnosticCodes.length>0&&
   evaluation.diagnosticCodes.every(code=>code==="MISSING_REQUIRED_TARGET_STEP"));
 return {evaluation,sequence:accepted?sequence:previous,accepted};
}
