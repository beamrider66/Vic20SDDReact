import type { ProjectCommand } from '../domain/commands'
import type { ProjectState } from '../domain/types'
import type { ProjectSessionSnapshot } from './ProjectSession'

export type SharedProjectSessionRequest =
  | {
      readonly type: 'execute'
      readonly label: string
      readonly command: ProjectCommand
    }
  | { readonly type: 'undo' }
  | { readonly type: 'redo' }
  | { readonly type: 'new-project'; readonly project: ProjectState }
  | { readonly type: 'mark-saved' }
  | { readonly type: 'disconnect' }

export type SharedProjectSessionResponse =
  | {
      readonly type: 'snapshot'
      readonly snapshot: ProjectSessionSnapshot
    }
  | {
      readonly type: 'error'
      readonly message: string
    }

export interface SharedProjectSessionPort {
  postMessage(message: SharedProjectSessionRequest): void
  addEventListener(
    type: 'message',
    listener: (event: MessageEvent<SharedProjectSessionResponse>) => void,
  ): void
  removeEventListener(
    type: 'message',
    listener: (event: MessageEvent<SharedProjectSessionResponse>) => void,
  ): void
  start?(): void
  close?(): void
}

export interface SharedProjectSessionHostPort {
  postMessage(message: SharedProjectSessionResponse): void
  onmessage:
    | ((event: MessageEvent<SharedProjectSessionRequest>) => void)
    | null
  start?(): void
}
