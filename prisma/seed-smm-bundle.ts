import { PrismaClient } from '@prisma/client'
import { createServiceOnce, seedSummary } from './seed-helpers'

const db = new PrismaClient()

async function main() {
  const smMm = await db.category.findUnique({ where: { slug: 'sm-mm' } })
  if (!smMm) throw new Error('sm-mm category not found — run the main seed first')

  await createServiceOnce(db, {
    data: {
      categoryId: smMm.id,
      name: 'SM/MM Bundle',
      description: 'Combined Social Media Marketing + Multimedia Production packages at a bundled discount',
      pricingType: 'monthly',
      serviceType: 'combined',
      order: 3,
      tiers: {
        create: [
          {
            label: 'Basic',
            order: 1,
            combinedValue: 650,
            saves: 32,
            pricing: { create: [{ model: 'monthly', price: 618 }] },
            features: {
              create: [
                { text: 'Basic Social Media Marketing', order: 1 },
                { text: 'Basic Multimedia Production', order: 2 },
              ],
            },
          },
          {
            label: 'Advanced',
            order: 2,
            featured: true,
            combinedValue: 950,
            saves: 95,
            pricing: { create: [{ model: 'monthly', price: 855 }] },
            features: {
              create: [
                { text: 'Advanced Social Media Marketing', order: 1 },
                { text: 'Advanced Multimedia Production', order: 2 },
              ],
            },
          },
          {
            label: 'Premium',
            order: 3,
            combinedValue: 1600,
            saves: 240,
            pricing: { create: [{ model: 'monthly', price: 1360 }] },
            features: {
              create: [
                { text: 'Premium Social Media Marketing', order: 1 },
                { text: 'Premium Multimedia Production', order: 2 },
              ],
            },
          },
        ],
      },
    },
  })

  console.log(`✅ SM/MM Bundle service in place (${seedSummary()})`)
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await db.$disconnect()
  })
