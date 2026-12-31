"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

export function OrderUpdates({message}:{message:string}) {
  const router=useRouter();
  useEffect(()=>{
    const refresh=()=>{ if(document.visibilityState==="visible") router.refresh(); };
    const timer=setInterval(refresh,60000);
    document.addEventListener("visibilitychange",refresh);
    return ()=>{ clearInterval(timer); document.removeEventListener("visibilitychange",refresh); };
  },[router]);
  return <p role="status" aria-live="polite" aria-atomic="true">{message}</p>;
}
