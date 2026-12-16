import type { CRMAdapter } from './types'

// HubSpot implementation — activate by setting CRM_PROVIDER=hubspot
// and HUBSPOT_API_KEY in environment variables.
export const hubspotAdapter: CRMAdapter = {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  async createLead(_data) {
    // TODO: implement HubSpot contacts API
    // POST https://api.hubapi.com/crm/v3/objects/contacts
    throw new Error('HubSpot adapter not yet implemented')
  },

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  async createProposal(_leadId, _data) {
    // TODO: implement HubSpot deals API
    // POST https://api.hubapi.com/crm/v3/objects/deals
    throw new Error('HubSpot adapter not yet implemented')
  },
}
