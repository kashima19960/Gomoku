/* Classic Web Worker host for Rapfi WebAssembly engine */
let engineInstance = null

function locateFile(url, engineDirURL) {
  if (/^rapfi.*\.data$/.test(url)) {
    return `${engineDirURL}rapfi.data`
  }
  return `${engineDirURL}${url}`
}

self.onmessage = function onMessage(event) {
  const payload = event.data || {}
  const { type, data } = payload

  if (type === 'command') {
    if (!engineInstance) {
      self.postMessage({ type: 'stderr', data: 'Rapfi engine is not initialized' })
      return
    }
    engineInstance.sendCommand(data)
    return
  }

  if (type === 'init') {
    const { engineURL, memoryArgs } = data
    const engineDirURL = engineURL.substring(0, engineURL.lastIndexOf('/') + 1)
    try {
      self.importScripts(engineURL)
      const factory = self.Rapfi
      if (typeof factory !== 'function') {
        throw new Error('Global Rapfi factory was not exported by engine script')
      }
      factory({
        locateFile: (url) => locateFile(url, engineDirURL),
        onReceiveStdout: (line) => self.postMessage({ type: 'stdout', data: line }),
        onReceiveStderr: (line) => self.postMessage({ type: 'stderr', data: line }),
        onExit: (code) => self.postMessage({ type: 'exit', data: code }),
        setStatus: (status) => self.postMessage({ type: 'status', data: status }),
        wasmMemory: memoryArgs ? new WebAssembly.Memory(memoryArgs) : undefined,
      })
        .then((instance) => {
          engineInstance = instance
          self.postMessage({ type: 'ready' })
        })
        .catch((err) => {
          self.postMessage({
            type: 'error',
            data: err instanceof Error ? err.message : String(err),
          })
        })
    } catch (err) {
      self.postMessage({
        type: 'error',
        data: err instanceof Error ? err.message : String(err),
      })
    }
    return
  }

  self.postMessage({ type: 'stderr', data: `Unknown worker message type: ${String(type)}` })
}
