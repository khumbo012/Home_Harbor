// Test-only recovery package. Synthetic data, in-memory ephemeral key; never real customer backup tooling.
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import assert from 'node:assert/strict';
export const checksum = bytes => createHash('sha256').update(bytes).digest('hex');
export function seal(bytes, key) {
  const iv=randomBytes(12);
  const cipher=createCipheriv('aes-256-gcm',key,iv);
  const ciphertext=Buffer.concat([cipher.update(bytes),cipher.final()]);
  return {iv,ciphertext,tag:cipher.getAuthTag()};
}
export function open(envelope,key) {
  const decipher=createDecipheriv('aes-256-gcm',key,envelope.iv);
  decipher.setAuthTag(envelope.tag);
  return Buffer.concat([decipher.update(envelope.ciphertext),decipher.final()]);
}
export const objectKey = row => row.bucket_id+'/'+row.name;
export function manifestFor(rows, objects) {
  return rows.map(row => {
    const id=objectKey(row);
    const bytes=objects.get(id);
    assert.ok(Buffer.isBuffer(bytes), 'Missing binary for metadata');
    return {id,size:bytes.length,sha256:checksum(bytes)};
  }).sort((a,b)=>a.id.localeCompare(b.id));
}
export function verifyRecoveryObjects(rows, objects, manifest) {
  assert.equal(new Set(rows.map(objectKey)).size,rows.length,'Duplicate storage metadata');
  assert.equal(objects.size,rows.length,'Object count does not match metadata');
  assert.deepEqual(manifestFor(rows,objects),manifest,'Storage checksum or mapping mismatch');
}
