import { z } from 'zod'
import { containsUnstorableText, UNSTORABLE_TEXT_ERROR } from './text'

// Reads and validates a JSON body; returns either the data or a ready 400 message.
export async function parseJson<T extends z.ZodType>(req: Request, schema: T) {
  let json: unknown
  try {
    json = await req.json()
  } catch {
    return { ok: false as const, error: 'Invalid JSON body' }
  }
  if (containsUnstorableText(json)) return { ok: false as const, error: UNSTORABLE_TEXT_ERROR }
  const parsed = schema.safeParse(json)
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    const where = issue?.path.length ? ` (${issue.path.join('.')})` : ''
    return { ok: false as const, error: `${issue?.message ?? 'Invalid request'}${where}` }
  }
  return { ok: true as const, data: parsed.data as z.infer<T> }
}
