import {useLayoutEffect,useState,type RefObject} from 'react';

type Placement={left:number;top:number}|{docked:true}|null;
/** Place controls beside a selected piece without obscuring it or the app navigation. */
export function usePieceTools(
 anchorSelector:string|null,
 boardRef:RefObject<HTMLDivElement|null>,
 toolsRef:RefObject<HTMLDivElement|null>,
){
 const [placement,setPlacement]=useState<Placement>(null);
 useLayoutEffect(()=>{
  const board=boardRef.current,tools=toolsRef.current;
  const cell=anchorSelector?board?.querySelector(anchorSelector):null;
  if(!board||!tools||!cell){setPlacement(null);return;}
  const doc=board.ownerDocument,win=doc.defaultView!;
  const stage=board.closest<HTMLElement>('[data-gx3-campo]');
  const nav=doc.querySelector<HTMLElement>('[data-ux3-nav]');
  const view=win.visualViewport;
  function measure(){
   if(!board||!tools||!cell)return;
   const b=board.getBoundingClientRect(),c=cell.getBoundingClientRect(),t=tools.getBoundingClientRect();
   const scroller=cell.closest('.story-grid-wrap,.c03-board')?.getBoundingClientRect()??b;
   const navRect=nav?.getBoundingClientRect(),stageRect=stage?.getBoundingClientRect();
   const top=Math.max(b.top,stageRect?.top??0,view?.offsetTop??0)+4;
   const bottom=Math.min(scroller.bottom,stageRect?.bottom??win.innerHeight,(view?.offsetTop??0)+(view?.height??win.innerHeight),navRect?.height?navRect.top:win.innerHeight)-4;
   const start=Math.max(b.left,view?.offsetLeft??0)+3;
   const end=Math.min(b.right,(view?.offsetLeft??0)+(view?.width??win.innerWidth))-3;
   if(c.right<=Math.max(scroller.left,start)||c.left>=Math.min(scroller.right,end)||c.bottom<=top||c.top>=bottom){
    // Keep an already focused action reachable if the player scrolls the piece away.
    setPlacement(previous=>tools.contains(doc.activeElement)?(previous&&'docked' in previous?previous:{docked:true}):null);return;
   }
   const menuWidth=t.width,menuHeight=t.height;
   const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(v,hi));
   const horizontal=clamp(c.left+c.width/2-menuWidth/2,start,end-menuWidth);
   const vertical=clamp(c.top+c.height/2-menuHeight/2,top,bottom-menuHeight);
   const p=c.top-menuHeight-4>=top?{left:horizontal,top:c.top-menuHeight-4}:
    c.bottom+4+menuHeight<=bottom?{left:horizontal,top:c.bottom+4}:
    c.left-menuWidth-4>=start&&vertical+menuHeight<=bottom?{left:c.left-menuWidth-4,top:vertical}:
    c.right+4+menuWidth<=end&&vertical+menuHeight<=bottom?{left:c.right+4,top:vertical}:null;
   if(!p||menuWidth>end-start){setPlacement(previous=>previous&&'docked' in previous?previous:{docked:true});return;}
   const next={left:p.left-b.left,top:p.top-b.top};
   setPlacement(previous=>previous&&'left' in previous&&previous.left===next.left&&previous.top===next.top?previous:next);
  }
  measure();win.addEventListener('resize',measure);doc.addEventListener('scroll',measure,true);
  view?.addEventListener('resize',measure);view?.addEventListener('scroll',measure);
  const observer=new ResizeObserver(measure);observer.observe(board);observer.observe(tools);
  return()=>{observer.disconnect();win.removeEventListener('resize',measure);doc.removeEventListener('scroll',measure,true);view?.removeEventListener('resize',measure);view?.removeEventListener('scroll',measure);};
 },[anchorSelector,boardRef,toolsRef]);
 return {style:placement&&'left' in placement?placement:undefined,shown:placement!==null,docked:!!placement&&'docked' in placement};
}
