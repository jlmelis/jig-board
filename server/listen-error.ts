/** One line saying why the server could not start and what to do about it. */
export function describeListenError(e: NodeJS.ErrnoException, port: number): string {
  if (e.code === 'EADDRINUSE') {
    return `Port ${port} is in use: stop the other jig-board or set PORT to another port.`
  }
  if (e.code === 'EACCES') {
    return `No permission to use port ${port}: set PORT to a port above 1023.`
  }
  return `Could not start the server on port ${port} (${e.message}). Set PORT to another port.`
}
