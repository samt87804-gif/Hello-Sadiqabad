const UUID_PATTERN=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const GOVERNMENT_JOB_POSTER_R2_BASE_URL='https://media.hellosadiqabad.com';

export function buildGovernmentJobPosterObjectKey(userId:string,fileId:string):string {
 if(!UUID_PATTERN.test(userId)||!UUID_PATTERN.test(fileId))throw new Error('Invalid Government Jobs poster identity.');
 return 'government-jobs/'+userId+'/'+fileId+'.webp';
}

export function isGovernmentJobPosterObjectKey(value:string,userId?:string):boolean {
 if(typeof value!=='string'||value.length>512)return false;
 const match=value.match(/^government-jobs\/([0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})\/([0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})\.webp$/i);
 return Boolean(match&&(!userId||match[1].toLowerCase()===userId.toLowerCase()));
}

export function getGovernmentJobPosterPublicUrl(objectKey:string):string {
 if(!isGovernmentJobPosterObjectKey(objectKey))throw new Error('Invalid Government Jobs poster object key.');
 return GOVERNMENT_JOB_POSTER_R2_BASE_URL+'/'+objectKey;
}
