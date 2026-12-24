import { FileText } from "lucide-react";
import { useState } from "react";
import { Group, Row, useHarbor } from "../components/harbor";
import { AddButton, EmptyState, PageHeader, SearchAndFilterBar } from "../components/home-harbor-ui";
import type { AppData, DocItem } from "../types";
import { daysUntil, propertyName } from "../utils";

import { inputClass } from "./Fields";

export function Documents({ data, onAdd, onOpen, onEdit, onDelete }: { data: AppData; onAdd: () => void; onOpen: (filePath: string) => void; onEdit: (doc: DocItem) => void; onDelete: (id: string) => void }) {
  const [query, setQuery] = useState("");
  const h=useHarbor();
  const [property,select]=useState("");
  const [type, setType] = useState<string>("all");
  const filtered = data.docs.filter((doc) => {
    if(property && doc.propertyId!==property)return false;
    const text = `${doc.name} ${doc.unit||""} ${doc.fileName||""} ${doc.tenantName} ${propertyName(data, doc.propertyId)}`.toLowerCase();
    return text.includes(query.toLowerCase()) && (type === "all" || doc.type === type);
  });

  return (
    <div className="mx-auto w-full max-w-5xl pb-24 lg:pb-10">
      <PageHeader title="Documents" onBack={()=>h.nav("more")} subtitle={`${data.docs.length} ${data.docs.length===1?"file":"files"} · Stored privately for your records`} action={<AddButton label="Upload" onClick={onAdd} />} />
      <SearchAndFilterBar query={query} onQueryChange={setQuery} placeholder="Search documents..." filters={["all", "lease", "inspection", "warranty", "invoice", "manual", "receipt", "application", "other"] as const} activeFilter={type} onFilterChange={setType} />
      <div className="space-y-2 px-4">
        <select aria-label="Filter files by property" className={inputClass} value={property} onChange={e=>select(e.target.value)}>
          <option value="">All properties</option>{data.properties.map(p=><option value={p.id} key={p.id}>{p.name}</option>)}
        </select>
        {!!filtered.length&&<h2 className="hh-heading pt-3">Recently added ({filtered.length})</h2>}
        {filtered.length === 0 ? <EmptyState icon={FileText} title="No documents found" /> : <Group>{filtered.map(doc=>{
          const days=daysUntil(doc.expiry);
          const pdf=doc.mimeType==="application/pdf"||/\.pdf$/i.test(doc.fileName||doc.name);
          const tone=days===null?"":days<0?"text-[var(--hh-urgent)]":days<=30?"text-[var(--hh-warning)]":"text-[var(--hh-success)]";
          return <Row key={doc.id} icon={FileText} pdf={pdf} title={doc.name} onClick={()=>h.push("document",doc.id)}
            detail={<>{propertyName(data,doc.propertyId)} · {doc.type} · {doc.size}
              <span className={"block "+tone}>{days===null?doc.date:(days<0?"Expired ":"Expires ")+doc.expiry}</span></>}/>;
        })}</Group>}
      </div>
    </div>
  );
}
