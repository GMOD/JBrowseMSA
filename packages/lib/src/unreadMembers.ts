function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** a member of a record the viewer does not read, and why */
export interface UnreadMember {
  member: string
  message: string
}

/**
 * Each member of `record` outside `known` that holds a value. A member
 * `retired` maps to a 12.0 spelling names that spelling, since a snapshot
 * lifts only the record that writes the old one alone.
 */
export function unreadMembers(
  record: unknown,
  known: readonly string[],
  retired: Readonly<Record<string, string>> = {},
  prefix = '',
): UnreadMember[] {
  return isRecord(record)
    ? Object.entries(record)
        .filter(
          ([member, value]) => value !== undefined && !known.includes(member),
        )
        .map(([member]) => {
          const spelled = retired[member]
          return {
            member: `${prefix}${member}`,
            message:
              spelled === undefined
                ? `${prefix}${member} is not read here: the viewer reads ${known.map(m => `${prefix}${m}`).join(', ')}`
                : `${prefix}${member} is the 11.x spelling of ${spelled}, and the viewer reads only ${spelled}`,
          }
        })
    : []
}
