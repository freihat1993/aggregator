import type { CRMAdapter } from './types'

// Stub adapter — logs to console, no external call.
// Used when CRM_PROVIDER is unset or 'stub', which includes production until a
// real CRM is wired up — so it must not write client personal data (name,
// email, phone, notes) to the server logs. It logs ids and amounts only.
export const stubAdapter = {
  async createLead(data) {
    const id = `stub_lead_${Date.now()}`
    console.log('[CRM Stub] createLead:', { id, source: data.source, website: data.website })
    return { id }
  },

  async createProposal(leadId, data) {
    const id = `stub_proposal_${Date.now()}`
    console.log('[CRM Stub] createProposal:', {
      id,
      leadId,
      bundleName: data.bundleName,
      billingCycle: data.billingCycle,
      totalOneOff: data.totalOneOff,
      totalMonthly: data.totalMonthly,
      items: data.items.length,
    })
    return { id }
  },
} satisfies CRMAdapter
