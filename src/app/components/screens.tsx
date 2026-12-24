import React from "react";
import {useHarbor} from "./harbor";
import {AssetDetail,Equipment,HistoryPage,Contractors,DocumentDetail,AssetForm,ServiceForm,ContactForm} from "./records";
import {Quick,Preferences,Profile,Offline,Alerts,Billing,TasksExtra,TenantPages} from "./operations-pages";

export function ScreenView(){
  const {route}=useHarbor();
  switch(route?.screen){
    case "asset":return <AssetDetail/>;
    case "equipment":return <Equipment/>;
    case "history":return <HistoryPage/>;
    case "contractors":return <Contractors/>;
    case "document":return <DocumentDetail/>;
    case "alerts":return <Alerts/>;
    case "preferences":return <Preferences/>;
    case "profile":return <Profile/>;
    case "offline":return <Offline/>;
    case "billing":case "plans":case "cancel":case "limit":return <Billing/>;
    case "task":case "templates":return <TasksExtra/>;
    case "link":case "linkReady":case "activation":case "lease":case "tenant":return <TenantPages/>;
    default:return null;
  }
}
export function PanelView(){
  const {panel}=useHarbor();
  switch(panel?.kind){
    case "assetForm":case "replacement":return <AssetForm/>;
    case "service":return <ServiceForm/>;
    case "contractor":return <ContactForm/>;
    case "quick":return <Quick/>;
    default:return null;
  }
}
