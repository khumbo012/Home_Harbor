import {createContext,useContext} from "react";
import type {AppData,AppProfile,Tab,EditableRecord,ModalKind,Tenant,TenantRequest,ReminderItem,DocItem} from "../types";

export type Screen = "equipment"|"asset"|"history"|"contractors"|"alerts"|"preferences"|"plans"|"billing"|"cancel"|"limit"|"document"|"tenant"|"lease"|"link"|"task"|"templates"|"profile"|"linkReady"|"activation"|"offline";
export type Route = {screen:Screen;id?:string};
export type Panel = "assetForm"|"replacement"|"service"|"contractor"|"quick";
export type Harbor = {
  data:AppData;profile:AppProfile;requests:TenantRequest[];reminders:ReminderItem[];
  route?:Route; panel?:{kind:Panel;id?:string}; push:(screen:Screen,id?:string)=>void;
  back:()=>void; sheet:(kind:Panel,id?:string)=>void; close:()=>void;
  update:(change:(current:AppData)=>AppData)=>void; nav:(tab:Tab)=>void; property:(id:string)=>void;
  add:(kind:NonNullable<ModalKind>,propertyId?:string,assetId?:string,template?:number)=>void;
  edit:(record:NonNullable<EditableRecord>)=>void; review:(request:TenantRequest)=>void;
  remove:(id:string)=>void; open:(path:string)=>void; complete:(id:string)=>void;
  linkFailure?:string; linkPending?:boolean;
  renew:(tenant:Tenant)=>void; manage:(tenant:Tenant,action:"unit-copy"|"unit-revoke"|"unit-replace"|"preview"|"share")=>void;
  signOut:()=>void; exportData:()=>void; notifications:boolean; toggleNotifications:()=>void;
  saveProfile:(p:AppProfile)=>void; retry:()=>void; sync:string;
  settings:(page:"privacy"|"feedback"|"support"|"terms")=>void;
};
export const HarborContext=createContext<Harbor|null>(null);
export const useHarbor=()=>useContext(HarborContext)!;
