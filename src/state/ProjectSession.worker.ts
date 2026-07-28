/// <reference lib="webworker" />

import { createDefaultProject } from '../domain/project'
import { SharedProjectSessionHost } from './SharedProjectSessionHost'

const workerScope = globalThis as unknown as SharedWorkerGlobalScope
const host = new SharedProjectSessionHost(createDefaultProject())

workerScope.onconnect = (event: MessageEvent) => {
  for (const port of event.ports) {
    host.connect(port)
  }
}
