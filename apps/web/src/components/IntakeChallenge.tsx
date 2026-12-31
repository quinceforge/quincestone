import { useEffect, useRef, useState } from "react";

type Widget = { render: (target: HTMLElement, options: Record<string,unknown>)=>string; remove:(id:string)=>void };
function widget() { return (window as typeof window & {turnstile?:Widget}).turnstile; }
let loading: Promise<Widget> | undefined;
function loadWidget():Promise<Widget> {
  const existing=widget();
  if(existing) return Promise.resolve(existing);
  if(!loading) loading=new Promise((resolve,reject)=>{
    const script=document.createElement("script");
    script.src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.async=true;
    script.onload=()=>{const api=widget();if(api)resolve(api);else reject(new Error("Verification unavailable"));};
    script.onerror=()=>reject(new Error("Verification unavailable"));
    document.head.appendChild(script);
  });
  return loading;
}
export function IntakeChallenge({onToken}:{onToken:(token:string)=>void}) {
  const container=useRef<HTMLDivElement>(null);
  const [failed,setFailed]=useState(false);
  const sitekey=import.meta.env.VITE_QUINCESTONE_INTAKE_SITE_KEY?.trim();
  useEffect(()=>{
    onToken("");
    if(!sitekey)return;
    let active=true;let id:string|undefined;let api:Widget|undefined;
    void loadWidget().then(value=>{
      if(!active||!container.current)return;
      api=value;
      id=api.render(container.current,{sitekey,action:"public_intake",theme:"dark",size:"flexible",callback:(token:string)=>{if(active)onToken(token);},"expired-callback":()=>{if(active)onToken("");},"error-callback":()=>{if(active){onToken("");setFailed(true);}}});
    }).catch(()=>{if(active)setFailed(true);});
    return()=>{active=false;if(api&&id)api.remove(id);};
  },[onToken,sitekey]);
  if(!sitekey||failed)return <p className="form-status" role="status">Online verification is unavailable. You can still <a href="mailto:hello@quincestone.com">email Quincestone</a>.</p>;
  return <div ref={container} aria-label="Submission verification" />;
}
