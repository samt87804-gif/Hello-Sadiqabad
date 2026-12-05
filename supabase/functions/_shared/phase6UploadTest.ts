const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function createPhase6UploadTestObjectKey(userId: string, objectId: string): string {
  if (!UUID_PATTERN.test(userId) || !UUID_PATTERN.test(objectId)) {
    throw new Error("Invalid Phase 6 test object identity");
  }
  return `phase6-upload-test/${userId}/${objectId}.webp`;
}

export function isPhase6UploadTestObjectKey(value: unknown, userId: string): value is string {
  if (typeof value !== "string" || !UUID_PATTERN.test(userId)) return false;
  return new RegExp(
    `^phase6-upload-test/${userId}/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\\.webp$`,
    "i",
  ).test(value);
}
