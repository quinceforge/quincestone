"use client";
import { useActionState } from "react";
import { runCatalogCommand } from "./actions";
export function CommandForm({id,version,action,button,children}:{id:string;version:string;action:string;button:string;children:React.ReactNode}) {
  const [state,submit,pending]=useActionState(runCatalogCommand,{error:""});
  return <form className="catalog-command" action={submit}>
    <input type="hidden" name="id" value={id}/><input type="hidden" name="version" value={version}/><input type="hidden" name="action" value={action}/>
    {children}
    {state.error && <p role="alert">{state.error}</p>}
    <button type="submit" disabled={pending}>{pending?"Saving…":button}</button>
  </form>;
}
