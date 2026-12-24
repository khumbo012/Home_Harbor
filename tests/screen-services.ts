export const loadCloudPortfolio = async()=>null;
export const saveCloudPortfolio = async()=>crypto.randomUUID();
export const loadTenantRequests = async()=>[];
export const recordAnalyticsEvent = async()=>{};
export const supabase = { functions:{invoke:async()=>({data:{reference:"QA01",status:"open",submittedAt:"2026-12-01"}})} };
let firstKey:string;
export async function tenantIntake(body:FormData,token:string,key:string){
 if(!body.get("details") || !key || !token) throw Error("Missing intake fields");
 if(!firstKey){ firstKey=key; throw Error("Fixture connection interrupted") }
 if(firstKey!==key) throw Error("Changed retry key");
 return {submitted:true,reference:"QA01",tracking:"fixture"};
}
const unexpected=()=>{throw Error("Unexpected service call")};
export {unexpected as deleteOwnAccount,unexpected as openDocumentFile,unexpected as updateTenantRequestStatus,unexpected as uploadDocumentFile,unexpected as submitFeedback,unexpected as loadAnalyticsSummary};
