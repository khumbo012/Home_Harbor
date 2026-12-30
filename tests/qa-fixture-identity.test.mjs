import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assertFixtureConfig, assertFixtureIdentity } from './qa-fixture-identity.mjs';
const fixture={email:'qa-00000000-0000-4000-8000-000000000001@example.invalid',id:'00000000-0000-4000-8000-000000000002',password:'synthetic-only',key:'sb_publishable_test_fixture'};
const user={id:fixture.id,email:fixture.email,email_confirmed_at:'2026-12-29T00:00:00Z'};
test('dashboard-generated distinct email and Auth UUID are explicitly bound',()=>{
  assert.doesNotThrow(()=>assertFixtureConfig(fixture));
  assert.doesNotThrow(()=>assertFixtureIdentity(user,fixture));
});
test('fixture configuration rejects ordinary accounts, missing identity and privileged keys',()=>{
  for (const patch of [{email:'customer@example.com'},{email:'qa-123@example.invalid'},{id:undefined},{id:'wrong'},{password:''},{key:'sb_secret_test'}])
    assert.throws(()=>assertFixtureConfig({...fixture,...patch}),/Invalid disposable/);
});
test('wrong signed-in UUID or email and unconfirmed identity are rejected',()=>{
  for (const patch of [{id:'00000000-0000-4000-8000-000000000003'},{email:'qa-other@example.invalid'},{email_confirmed_at:null}])
    assert.throws(()=>assertFixtureIdentity({...user,...patch},fixture),/identity mismatch/);
});
