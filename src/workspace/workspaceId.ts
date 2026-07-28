export interface WorkspaceUuidProvider {
  readonly randomUUID?: () => string
}

let fallbackSequence = 0

export function createWorkspaceId(
  prefix: string,
  uuidProvider: WorkspaceUuidProvider | undefined = globalThis.crypto,
): string {
  try {
    const uuid = uuidProvider?.randomUUID?.()
    if (uuid !== undefined && uuid.length > 0) {
      return `${prefix}-${uuid}`
    }
  } catch {
    // Plain-HTTP browsers may expose crypto without allowing randomUUID.
  }

  fallbackSequence += 1
  return [
    prefix,
    Date.now().toString(36),
    fallbackSequence.toString(36),
    Math.random().toString(36).slice(2),
  ].join('-')
}
