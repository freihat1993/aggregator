import { Prisma } from '@prisma/client'

// Prisma throws P2025 when update/delete targets a row that doesn't exist.
export function isNotFound(err: unknown) {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2025'
}

// P2002: a unique column (e.g. a website's link name) already has this value.
export function isUniqueViolation(err: unknown) {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002'
}
