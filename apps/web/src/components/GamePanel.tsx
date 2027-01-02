import React,{useId,useLayoutEffect,useRef} from 'react';
import './game-panel.css';

export function focusGameControl(control:HTMLElement|null|undefined){
 if(!control?.isConnected)return;
 control.scrollIntoView({block:'nearest',inline:'nearest'});
 control.focus({preventScroll:true});
}

type SheetProps={id:string;title:string;closeLabel:string;onClose:()=>void;trigger:React.RefObject<HTMLElement|null>;children:React.ReactNode;className?:string;marker?:'help'|'settings'};
/** Keep the game mounted and put the only blocking UI in the browser's top layer. */
export function GameSheet({id,title,closeLabel,onClose,trigger,children,className,marker}:SheetProps){
 const dialog=useRef<HTMLDialogElement>(null),close=useRef<HTMLButtonElement>(null),heading=useId();
 useLayoutEffect(()=>{
  const node=dialog.current,entry=trigger.current;if(!node)return;
  if(typeof node.showModal==='function')node.showModal();else node.setAttribute('open','');
  close.current?.focus({preventScroll:true});
  return()=>{
   if(node.open){if(typeof node.close==='function')node.close();else node.removeAttribute('open');}
   if(entry?.isConnected)requestAnimationFrame(()=>focusGameControl(entry));
  };
 },[trigger]);
 return <dialog ref={dialog} className={'gx4-sheet'+(className?' '+className:'')} id={id} aria-labelledby={heading}
  data-gx4-sheet={marker??''} data-game-help={marker==='help'?'':undefined} data-settings-panel={marker==='settings'?'':undefined}
  onCancel={e=>{e.preventDefault();onClose();}}>
  <div className="gx4-sheet-frame">
   <header className="gx4-panel-header"><h2 id={heading}>{title}</h2><button ref={close} type="button" className="button button--ghost" onClick={onClose}>{closeLabel}</button></header>
   <div className="gx4-sheet-content">{children}</div>
  </div>
 </dialog>;
}

type DetailsProps={label:React.ReactNode;closeLabel:string;children:React.ReactNode;className?:string;onToggle?:((open:boolean)=>void);initiallyOpen?:boolean;markers?:Record<`data-${string}`,string>};
/** Disclosure remains in flow, so touching the board never leaves an orphaned floating overlay. */
export function GameDetails({label,closeLabel,children,className,onToggle,initiallyOpen,markers}:DetailsProps){
 const panel=useRef<HTMLDetailsElement>(null),toggle=useRef<HTMLElement>(null);
 const close=()=>{if(panel.current)panel.current.open=false;focusGameControl(toggle.current);};
 const closeOnEsc=(e:React.KeyboardEvent)=>{if(e.key==='Escape'&&panel.current?.open){e.preventDefault();e.stopPropagation();close();}};
 return <details {...markers} ref={panel} open={initiallyOpen||undefined} className={'gx4-disclosure'+(className?' '+className:'')} onKeyDown={closeOnEsc} onToggle={e=>onToggle?.(e.currentTarget.open)}>
  <summary ref={el=>{toggle.current=el;}}>{label}</summary>
  <div className="gx4-disclosure-body"><div className="gx4-panel-actions"><button className="button button--ghost" type="button" onClick={close}>{closeLabel}</button></div>{children}</div>
 </details>;
}

type InlineProps={id:string;label:string;closeLabel:string;onClose:()=>void;children:React.ReactNode;className?:string;data?:Record<`data-${string}`,string>};
export function InlineGamePanel({id,label,closeLabel,onClose,children,className,data}:InlineProps){
 return <section {...data} id={id} aria-label={label} className={'gx4-inline-panel'+(className?' '+className:'')} onKeyDown={e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();onClose();}}}>
  <div className="gx4-panel-actions"><button type="button" className="button button--ghost" onClick={onClose}>{closeLabel}</button></div>
  {children}
 </section>;
}
