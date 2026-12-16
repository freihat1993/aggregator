export const defaultFields = {
  name: 'name', email: 'email', phone: 'phonenumber', company: 'company',
  source: 'source', status: 'status', assigned: 'assigned', description: 'description',
}
export type FieldNames = typeof defaultFields
export type CrmForm = {
  enabled: boolean
  endpoint: string
  auth: 'authtoken' | 'Bearer' | 'X-API-Key'
  timeoutSeconds: number
  statusId: number | null
  assignedId: number | null
  defaultSourceId: number | null
  fields: FieldNames
}
export type CrmView = {
  settings: CrmForm
  revision: string | null
  tokenSource: 'admin' | 'server' | 'none'
  updatedAt: string | null
  origins: string[]
}
