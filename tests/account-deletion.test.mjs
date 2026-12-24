import { test } from "node:test";
import assert from "node:assert/strict";
import { recentPassword, eraseAccount } from "../supabase/functions/_shared/account-deletion.mjs";

test("recovery tokens, stale password claims and a different subject cannot authorize removal", () => {
  const token = (method, timestamp) => "a." + btoa(JSON.stringify({sub:"owner",amr:[{method,timestamp}]})) + ".b";
  assert.ok(recentPassword(token("password",999),"owner",1000));
  assert.equal(recentPassword(token("otp",999),"owner",1000),false);
  assert.equal(recentPassword(token("password",699),"owner",1000),false);
  assert.equal(recentPassword(token("password",999),"other",1000),false);
  assert.equal(recentPassword("bad","owner"),false);
});

function fixture(paths, failed = false) {
  const calls = [];
  return {calls,
    rpc: async () => ({data:paths.slice(0,100)}),
    storage:{from:bucket => ({remove:async names => {
      calls.push(bucket);
      if (failed) return {error:true};
      paths = paths.filter(row => row.bucket_id !== bucket || !names.includes(row.name));
      return {};
    }})},
    auth:{admin:{deleteUser:async (id,soft) => {calls.push([id,soft]); return {};}}}
  };
}
test("all buckets and pages are emptied before hard deletion",async () => {
  const client = fixture([...Array.from({length:100},(_,i)=>({bucket_id:"documents",name:"owner/"+i})),
    {bucket_id:"repair-photos",name:"owner/job/photo"},{bucket_id:"tenant-request-files",name:"owner/r/file"}]);
  await eraseAccount(client,"owner");
  assert.deepEqual(client.calls,["documents","tenant-request-files","repair-photos",["owner",false]]);
});
test("failed and out-of-scope files never trigger account removal", async () => {
  const a = fixture([{bucket_id:"documents",name:"owner/a"}],true);
  await assert.rejects(eraseAccount(a,"owner"));
  assert.deepEqual(a.calls,["documents"]);
  const b = fixture([{bucket_id:"documents",name:"owner2/a"}]);
  await assert.rejects(eraseAccount(b,"owner"));
  assert.deepEqual(b.calls,[]);
});
