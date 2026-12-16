export interface CRMQuoteSummary {
  bundleName: string
  billingCycle?: string | null
  totalOneOff?: number | null
  totalMonthly?: number | null
  items: Array<{ label: string; price: number }>
}

export interface CRMAdapter {
  createLead(data: {
    name: string
    email: string
    company?: string
    phone?: string
    /** Where the quote came from inside the app: 'bundle-checkout' | 'custom-builder' */
    source: string
    /** Name of the website the customer came from, if they used a website link */
    website?: string
    /** The CRM's own ID for that website's lead source (set per website in the admin) */
    crmSourceId?: number
    notes?: string
    quoteId?: string
    /** What the customer picked, for CRMs that can't take a proposal */
    quote?: CRMQuoteSummary
  }): Promise<{ id: string }>

  /** Optional: a CRM whose API access doesn't cover proposals leaves this out. */
  createProposal?(
    leadId: string,
    data: {
      bundleName: string
      totalOneOff?: number
      totalMonthly?: number
      billingCycle: string
      items: Array<{ label: string; price: number }>
    }
  ): Promise<{ id: string }>
}
