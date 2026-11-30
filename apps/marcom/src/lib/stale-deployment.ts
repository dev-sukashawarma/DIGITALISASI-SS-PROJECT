/**
 * Mendeteksi error akibat version skew setelah redeploy Next.js:
 * tab browser lama masih memegang Server Action ID atau chunk JS dari build sebelumnya.
 */
export function isStaleDeploymentError(error: unknown): boolean {
  const message =
    typeof error === 'string'
      ? error
      : error instanceof Error
      ? error.message
      : typeof error === 'object' && error !== null && 'message' in error
      ? String((error as { message?: unknown }).message ?? '')
      : ''

  if (!message) return false
  return (
    /failed to find server action/i.test(message) ||
    /server action .* was not found on the server/i.test(message) ||
    /failed-to-find-server-action/i.test(message) ||
    /chunkloaderror/i.test(message) ||
    /loading chunk .* failed/i.test(message)
  )
}
