import { repairGroup } from "./repairPresentation.mjs";

export function repairRows(data, requests) {
  const properties = new Map(data.properties.map(p => [p.id,p.name]));
  function row(item, source, group, priority) {
    const property = properties.get(item.propertyId) || item.propertyName || "Property unavailable";
    return {
      key: source + "-" + item.id, item, source, group, priority, property,
      search: [item.title, property, item.unit, item.vendor, item.tenantName, item.description]
        .filter(Boolean).join(" ").toLowerCase(),
    };
  }
  return [
    ...requests.map(item => row(item,"Tenant",repairGroup(item),item.urgency)),
    ...data.maintenance.map(item => row(item,"Owner",
      item.status === "resolved" ? "finished" :
      item.status === "in-progress" && item.priority !== "high" ? "handled" : "decision",item.priority)),
  ].sort((a,b) => Number(b.priority === "high") - Number(a.priority === "high"));
}

export function narrowRepairs(rows, query, property, urgent) {
  const term = query.trim().toLowerCase();
  return rows.filter(row => (!property || row.item.propertyId === property) &&
    (!urgent || row.priority === "high") && row.search.includes(term));
}
