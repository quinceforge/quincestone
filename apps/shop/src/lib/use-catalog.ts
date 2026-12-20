"use client";
import {useEffect,useState} from "react";
import {groupCatalog,loadCatalogRows,type Product} from "./catalog";
import {supabase} from "./supabase";

export function useCatalog() {
  const [state,setState]=useState<{products:Product[];loading:boolean;error:boolean}>({products:[],loading:true,error:false});
  const [attempt,setAttempt]=useState(0);
  useEffect(()=>{
    let active=true;
    void (async()=>{
      try {
        if(!supabase)throw new Error("Catalog unavailable.");
        const products=groupCatalog(await loadCatalogRows(supabase));
        if(active)setState({products,loading:false,error:false});
      } catch {
        if(active)setState({products:[],loading:false,error:true});
      }
    })();
    return ()=>{active=false;};
  },[attempt]);
  return {...state,retry:()=>{setState({products:[],loading:true,error:false});setAttempt(value=>value+1);}};
}
