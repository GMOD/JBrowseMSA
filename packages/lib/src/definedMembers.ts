/**
 * `record` without the members holding undefined, so a snapshot lists only
 * the keys it writes, as its JSON form does
 */
export function definedMembers<T extends object>(record: T) {
  const kept = { ...record }
  for (const key of Object.keys(kept)) {
    if (Reflect.get(kept, key) === undefined) {
      Reflect.deleteProperty(kept, key)
    }
  }
  return kept
}
