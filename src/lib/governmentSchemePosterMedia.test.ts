import {describe,it} from 'node:test';
import assert from 'node:assert/strict';
import {buildGovernmentSchemePosterObjectKey,getGovernmentSchemePosterPublicUrl,isGovernmentSchemePosterObjectKey} from './governmentSchemePosterMedia';

const user='00000000-0000-4000-8000-000000000001';
const file='00000000-0000-4000-8000-000000000002';

describe('Government Schemes R2 poster keys',()=>{
 it('builds an exact user-scoped public poster key',()=>{
  const key=buildGovernmentSchemePosterObjectKey(user,file);
  assert.equal(key,'government-schemes/'+user+'/'+file+'.webp');
  assert.equal(isGovernmentSchemePosterObjectKey(key,user),true);
  assert.equal(getGovernmentSchemePosterPublicUrl(key),'https://media.hellosadiqabad.com/'+key);
 });
 it('rejects malformed IDs and path traversal',()=>{
  assert.throws(()=>buildGovernmentSchemePosterObjectKey('../user',file));
  assert.equal(isGovernmentSchemePosterObjectKey('government-schemes/'+user+'/../secret.webp'),false);
  assert.equal(isGovernmentSchemePosterObjectKey('government-schemes/'+user+'/'+file+'.png'),false);
 });
 it('rejects another Admin user key when an expected user is supplied',()=>{
  const other='00000000-0000-4000-8000-000000000003';
  assert.equal(isGovernmentSchemePosterObjectKey(buildGovernmentSchemePosterObjectKey(other,file),user),false);
 });
});
