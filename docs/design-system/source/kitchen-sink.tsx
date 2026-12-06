// Hydrated test page for keyboard and focus verification (verify.mjs). Not a product surface.
import { useState } from "react";
import { createRoot } from "react-dom/client";
import { Button, DataTable, Dialog, Input, MenuButton, SiteHeader, SkipLink, Switch, Tabs, Toast, ToastProvider } from "../engineering/packages/ui/src";

function App() {
  const [open, setOpen] = useState(false);
  type Row = { id: string; name: string; n: number };
  return (
    <ToastProvider>
      <SkipLink />
      <SiteHeader app="corporate" nav={[{ label: "Platform", href: "#p" }, { label: "Edge", href: "#e" }]} actions={<Button size="compact">Create account</Button>} />
      <main id="main" tabIndex={-1} className="page">
        <h1 className="qs-heading qs-heading--h2">Keyboard test page</h1>
        <div data-test="tabs"><Tabs label="Test tabs" tabs={[{ label: "One", panel: <p>Panel one</p> }, { label: "Two", panel: <p>Panel two</p> }, { label: "Three", panel: <p>Panel three</p> }]} /></div>
        <div data-test="menu" className="mt-6"><MenuButton label="Actions" align="start" items={[{ label: "Rename" }, { label: "Duplicate" }, { label: "Delete", destructive: true }]} /></div>
        <div className="mt-6"><Button data-test="open-dialog" onClick={() => setOpen(true)}>Open dialog</Button></div>
        <Dialog open={open} onClose={() => setOpen(false)} title="Withdraw offer?" description="The counterparty is told immediately."
          footer={<><Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><Button variant="destructive" onClick={() => setOpen(false)}>Withdraw</Button></>}>
          <Input label="Reason" />
        </Dialog>
        <div data-test="switch" className="mt-6"><Switch label="Two-step verification" /></div>
        <div data-test="table" className="mt-6">
          <DataTable<Row> caption="Sortable" selectable rows={[{ id: "a", name: "Beta", n: 2 }, { id: "b", name: "Alpha", n: 1 }]}
            columns={[{ key: "name", header: "Name", cell: (r) => r.name, sortValue: (r) => r.name, primary: true }, { key: "n", header: "Count", cell: (r) => r.n, numeric: true, sortValue: (r) => r.n }]} />
        </div>
        <div data-test="toast" className="mt-6"><Toast>Saved</Toast></div>
      </main>
    </ToastProvider>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
