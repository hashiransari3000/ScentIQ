import { createEngine } from './engine.mjs'
const run = createEngine()
self.onmessage = async ({ data }) => {
  const { key, path, body, profile, community } = data
  try {
    self.postMessage({ key, result: await run(path, body, profile, community) })
  } catch {
    self.postMessage({ key, error: true })
  }
}
