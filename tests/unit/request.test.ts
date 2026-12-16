import { describe, expect, it } from 'vitest'
import { readCappedText } from '@/lib/request'

// A body stream that counts how much of it was actually pulled
function countingStream(totalBytes: number, chunkBytes = 1024) {
  let sent = 0
  const stream = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (sent >= totalBytes) return controller.close()
      const size = Math.min(chunkBytes, totalBytes - sent)
      sent += size
      controller.enqueue(new Uint8Array(size).fill(120))
    },
  })
  return { stream, read: () => sent }
}

const post = (body: BodyInit, headers: Record<string, string> = {}) =>
  new Request('http://x/api', { method: 'POST', body, headers, duplex: 'half' } as RequestInit)

describe('readCappedText', () => {
  it('returns the body when it is under the cap', async () => {
    expect(await readCappedText(post('{"a":1}'), 100)).toBe('{"a":1}')
  })

  it('decodes multi-byte UTF-8 (Arabic text) correctly', async () => {
    expect(await readCappedText(post('سلام — ok'), 100)).toBe('سلام — ok')
  })

  it('rejects up front when Content-Length is over the cap', async () => {
    const body = countingStream(10 * 1024 * 1024)
    expect(await readCappedText(post(body.stream, { 'content-length': String(10 * 1024 * 1024) }), 64 * 1024)).toBeNull()
    expect(body.read()).toBeLessThan(64 * 1024)
  })

  it('stops reading a streamed body without Content-Length once past the cap', async () => {
    const body = countingStream(10 * 1024 * 1024)
    expect(await readCappedText(post(body.stream), 64 * 1024)).toBeNull()
    // pulled roughly the cap, not the whole 10 MB
    expect(body.read()).toBeLessThan(128 * 1024)
  })
})
