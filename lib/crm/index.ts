import type { CRMAdapter } from './types'
import { stubAdapter } from './stub'
import { hubspotAdapter } from './hubspot'
import { perfex, perfexAdapter } from './perfex'
import { configFor, getOverride, view } from './settings'

function getAdapter(): CRMAdapter {
  const provider = process.env.CRM_PROVIDER ?? 'stub'

  switch (provider) {
    case 'perfex':
      return perfexAdapter
    case 'hubspot':
      return hubspotAdapter
    case 'stub':
    default:
      return stubAdapter
  }
}

export async function getCrm(): Promise<CRMAdapter | null> {
  const row = await getOverride().catch((error) => {
    // During rollout the previous environment settings remain active until migration.
    if (error?.code === 'P2021') return null
    throw error
  })
  if (!row) return getAdapter()
  const { settings } = view(row)
  return settings.enabled ? perfex(configFor(settings, row.encryptedToken)) : null
}
