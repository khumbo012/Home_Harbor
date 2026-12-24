import { CheckCircle2, ChevronRight } from "lucide-react";
import { AnimatePresence } from "motion/react";
import { useState } from "react";
import { useHarbor } from "../components/harbor";
import { AddButton, Button, EmptyState, PageHeader, SearchAndFilterBar, TaskCard } from "../components/home-harbor-ui";
import type { AppData, TaskItem } from "../types";
import { daysUntil, propertyName } from "../utils";

import { inputClass } from "./Fields";

export function Tasks({ data, onAdd, onEdit, onDelete, toggleTask }: { data: AppData; onAdd: () => void; onEdit: (task: TaskItem) => void; onDelete: (id: string) => void; toggleTask: (id: string) => void }) {
  const h=useHarbor();
  const [filter,setFilter] = useState("all");
  const [query,setQuery] = useState("");
  const [property,setProperty] = useState("");
  const visible = data.tasks.filter(task=>{
    if(property && task.propertyId!==property) return false;
    if(![task.title,task.unit,propertyName(data,task.propertyId)].join(" ").toLowerCase().includes(query.trim().toLowerCase())) return false;
    if(filter==="done") return task.status==="done";
    if(filter==="all"&&task.status==="done")return true;
    if(task.status!=="pending") return false;
    const days=daysUntil(task.dueDate);
    return filter==="all" || filter===task.priority || (filter==="recurring" && !!task.repeat) ||
      (days!==null && (filter==="today" && days===0 || filter==="overdue" && days<0 || filter==="upcoming" && days>0));
  }).sort((a,b)=>Number(a.status==="done")-Number(b.status==="done")||(daysUntil(a.dueDate) ?? Infinity)-(daysUntil(b.dueDate) ?? Infinity));
  const sectionFor = (task: TaskItem) => {
    if (task.status === "done") return "Completed";
    const days = daysUntil(task.dueDate);
    return days === null ? "No due date" : days < 0 ? "Overdue" : days === 0 ? "Today" : "Upcoming";
  };
  const highCount = data.tasks.filter((task) => task.status === "pending" && task.priority === "high").length;
  const overdueCount = data.tasks.filter((task) => task.status === "pending" && (daysUntil(task.dueDate) ?? 1) < 0).length;

  return (
    <div className="mx-auto w-full max-w-5xl pb-24 lg:pb-10">
      <PageHeader title="Tasks" subtitle={`${overdueCount} overdue · ${data.tasks.filter(t=>t.status==="pending"&&daysUntil(t.dueDate)===0).length} today · ${data.tasks.filter(t=>t.status==="pending"&&(daysUntil(t.dueDate)??0)>0).length} upcoming · ${highCount} urgent`} action={<AddButton label="Task" onClick={onAdd} />} />
      <div className="hh-task-filters"><SearchAndFilterBar query={query} onQueryChange={setQuery} placeholder="Search tasks, units or properties" filters={["all","overdue","today","upcoming","done","recurring","high","medium","low"]} activeFilter={filter} onFilterChange={setFilter}/></div>
      <div className="hh-task-scope mb-4 flex items-center gap-2 px-4">
        <select aria-label="Filter tasks by property" className={inputClass} value={property} onChange={e=>setProperty(e.target.value)}>
          <option value="">All properties</option>{data.properties.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <Button variant="ghost" className="shrink-0 whitespace-nowrap px-1 text-sm" onClick={()=>h.push("templates",property)}>Templates <ChevronRight size={15}/></Button></div>
      <div key={filter} tabIndex={-1} role="region" aria-label="Task list" className="hh-task-list space-y-2 px-4">
        <AnimatePresence initial={false}>
        {visible.map((task, index) => (
          <div key={task.id}>
            {(!index || sectionFor(visible[index-1]) !== sectionFor(task)) &&
              <h2 className="hh-heading pt-2">{sectionFor(task)} ({visible.filter(row=>sectionFor(row)===sectionFor(task)).length})</h2>}
          <TaskCard onDetail={()=>h.push("task",task.id)} key={task.id} data={data} task={task} onToggle={task.completedOn?undefined:toggleTask} onEdit={task.completedOn?undefined:onEdit} onDelete={task.completedOn?undefined:onDelete} />
          </div>
        ))}
        </AnimatePresence>
        {!visible.length && <EmptyState icon={CheckCircle2} title={filter === "done" ? "No completed tasks" : filter === "all" ? "No tasks yet" : "No matching tasks"} subtitle={filter === "done" ? "Completed tasks will appear here." : "Choose another filter or add a task."} />}
      </div>
    </div>
  );
}
