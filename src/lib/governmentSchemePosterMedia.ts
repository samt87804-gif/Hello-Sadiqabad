const UUID_PATTERN=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const GOVERNMENT_SCHEME_POSTER_R2_BASE_URL='https://media.hellosadiqabad.com';

export function buildGovernmentSchemePosterObjectKey(userId:string,fileId:string):string {
 if(!UUID_PATTERN.test(userId)||!UUID_PATTERN.test(fileId))throw new Error('Invalid Government Schemes poster identity.');
 return 'government-schemes/'+userId+'/'+fileId+'.webp';
}

export function isGovernmentSchemePosterObjectKey(value:string,userId?:string):boolean {
 if(typeof value!=='string'||value.length>512)return false;
 const parts=value.split('/');
 if(parts.length!==3||parts[0]!=='government-schemes'||!parts[2].endsWith('.webp'))return false;
 const fileId=parts[2].slice(0,-5);
 return UUID_PATTERN.test(parts[1])&&UUID_PATTERN.test(fileId)&&(!userId||parts[1].toLowerCase()===userId.toLowerCase());
}

export function getGovernmentSchemePosterPublicUrl(objectKey:string):string {
 if(!isGovernmentSchemePosterObjectKey(objectKey))throw new Error('Invalid Government Schemes poster object key.');
 return GOVERNMENT_SCHEME_POSTER_R2_BASE_URL+'/'+objectKey;
}
