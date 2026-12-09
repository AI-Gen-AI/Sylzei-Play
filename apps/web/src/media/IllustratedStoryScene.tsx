import React, { useEffect, useRef, useState } from "react";

interface Props {
  videoSrc: string;
  captionsSrc: string;
  posterSrc: string;
  description: string;
  dialogue: string;
  muted: boolean;
  subtitles: boolean;
}

export function IllustratedStoryScene({videoSrc,captionsSrc,posterSrc,description,dialogue,muted,subtitles}:Props){
  const [opened,setOpened]=useState(false);
  const [failed,setFailed]=useState(false);
  const video=useRef<HTMLVideoElement>(null);

  useEffect(()=>{
    const el=video.current;
    if(!opened||!el||failed)return;
    const visibility=()=>{if(document.hidden)el.pause();};
    document.addEventListener("visibilitychange",visibility);
    // Opening the scene is always an explicit gesture. If the browser
    // refuses playback, its native controls remain available.
    if(!document.hidden)void el.play().catch(()=>{});
    return ()=>{
      document.removeEventListener("visibilitychange",visibility);
      el.pause();
    };
  },[opened,failed,videoSrc]);

  return <section className="story-media" aria-label="Escena ilustrada opcional">
    {opened&&!failed?
      <video ref={video} className="story-media__video" src={videoSrc} poster={posterSrc}
        aria-label={description} playsInline controls preload="metadata" muted={muted}
        onError={()=>setFailed(true)}>
        {subtitles&&<track kind="captions" label="Español" srcLang="es" src={captionsSrc} default/>}
      </video>:
      <img className="story-scene" src={posterSrc} alt={description}/>}
    {failed&&<p role="status">La escena no se ha podido reproducir. Puedes continuar la aventura con la ilustración y el texto.</p>}
    {!opened||failed?
      <button type="button" className="button button--ghost" onClick={()=>{setFailed(false);setOpened(true);}}>
        {failed?"Volver a intentar la escena":"Ver escena ilustrada"}
      </button>:
      <button type="button" className="button button--ghost" onClick={()=>setOpened(false)}>Cerrar escena</button>}
    <p className="story-media__dialogue"><strong>Max:</strong> {dialogue}</p>
    <small>Escena ilustrada provisional · reproducción opcional</small>
  </section>;
}
