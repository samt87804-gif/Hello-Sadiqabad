import {describe,it} from 'node:test';
import assert from 'node:assert/strict';
import {buildGovernmentJobPosterObjectKey,getGovernmentJobPosterPublicUrl,isGovernmentJobPosterObjectKey} from './governmentJobPosterMedia';

const user='00000000-0000-4000-8000-000000000001';
const file='00000000-0000-4000-8000-000000000002';

describe('Government Jobs R2 poster keys',()=>{
 it('builds an exact user-scoped public poster key',()=>{
  const key=buildGovernmentJobPosterObjectKey(user,file);
  assert.equal(key,'government-jobs/'+user+'/'+file+'.webp');
  assert.equal(isGovernmentJobPosterObjectKey(key,user),true);
  assert.equal(getGovernmentJobPosterPublicUrl(key),'https://media.hellosadiqabad.com/'+key);
 });
 it('rejects malformed IDs and path traversal',()=>{
  assert.throws(()=>buildGovernmentJobPosterObjectKey('../user',file));
  assert.equal(isGovernmentJobPosterObjectKey('government-jobs/'+user+'/../secret.webp'),false);
  assert.equal(isGovernmentJobPosterObjectKey('government-jobs/'+user+'/'+file+'.png'),false);
 });
 it('rejects another Admin user key when an expected user is supplied',()=>{
  const other='00000000-0000-4000-8000-000000000003';
  assert.equal(isGovernmentJobPosterObjectKey(buildGovernmentJobPosterObjectKey(other,file),user),false);
 });
});
