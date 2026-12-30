import { primeGameAudio } from "../src/utils/gameAudio.js";

const pause=(ms:number)=>new Promise(r=>setTimeout(r,ms));

/**
 * WBS 3.2.5.02: el primer toque abre el audio, y solo cuando hay sonido.
 * Se cuenta cuántas veces se crea el motor de audio en cada caso.
 */
export async function gameAudioCases(test:(name:string,run:()=>Promise<void>)=>Promise<void>) {
  const withCounter=async(run:(created:()=>number)=>Promise<void>)=>{
    const host=window as unknown as {AudioContext?:unknown};
    const original=host.AudioContext;
    let created=0;
    class Counted {
      state="suspended";
      constructor(){created++;}
      resume(){return Promise.resolve();}
    }
    host.AudioContext=Counted;
    try { await run(()=>created); } finally { host.AudioContext=original; }
  };
  // El evento tiene que parecer del usuario: es la condición que mira primeGameAudio.
  const trusted=()=>({isTrusted:true} as unknown as Event);

  await test("AC-190: con sonido, el primer toque crea el motor de audio",async()=>{
    await withCounter(async created=>{
      primeGameAudio(trusted(),false);
      await pause(10);
      if(created()!==1)throw Error(`con sonido se crearon ${created()} motores de audio, se esperaba 1`);
    });
  });

  await test("AC-190: sin sonido, el primer toque no crea ningún motor de audio",async()=>{
    await withCounter(async created=>{
      primeGameAudio(trusted(),true);
      await pause(10);
      if(created()!==0)throw Error(`sin sonido se crearon ${created()} motores de audio, se esperaba 0`);
    });
  });

  await test("AC-190: un evento que no es del usuario no abre el audio",async()=>{
    await withCounter(async created=>{
      primeGameAudio({isTrusted:false} as unknown as Event,false);
      await pause(10);
      if(created()!==0)throw Error("un evento sintético abrió el audio");
    });
  });
}
