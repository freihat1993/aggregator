import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'
import { createBundleOnce, createServiceOnce, seedSummary } from './seed-helpers'

const db = new PrismaClient()

async function main() {
  console.log('Seeding database...')

  // ─── Admin User ───────────────────────────────────────────────────────────
  // Initial password comes from the environment — never hard-code it. An existing
  // admin is left untouched so re-seeding can't reset a password changed in the panel.
  const initialPassword = process.env.ADMIN_PASSWORD
  if (!initialPassword || initialPassword.length < 12) {
    throw new Error('Set ADMIN_PASSWORD (min 12 characters) before running the seed')
  }
  const password = await bcrypt.hash(initialPassword, 12)
  await db.adminUser.upsert({
    where: { email: 'admin@holding-company.example' },
    update: {},
    create: { email: 'admin@holding-company.example', password, name: 'Holding Company Admin' },
  })
  console.log('✓ Admin user ready (email: admin@holding-company.example, password from ADMIN_PASSWORD)')

  // ─── Categories & Services ────────────────────────────────────────────────

  // 1. Social Media & Multimedia
  const smMm = await db.category.upsert({
    where: { slug: 'sm-mm' },
    update: {},
    create: { name: 'Social Media & Multimedia', slug: 'sm-mm', order: 1 },
  })

  const socialMedia = await createServiceOnce(db, {
    data: {
      categoryId: smMm.id,
      name: 'Social Media Marketing',
      description: 'Platform management across Instagram, Facebook, TikTok, LinkedIn, YouTube & more',
      pricingType: 'monthly',
      serviceType: 'individual',
      order: 1,
      tiers: {
        create: [
          {
            label: 'Basic', order: 1,
            pricing: { create: [{ model: 'monthly', price: 350 }] },
            features: { create: [
              { text: '2 posts + 1 reel/week', order: 1 },
              { text: '22 stories/mo', order: 2 },
              { text: '1 active ad/day', order: 3 },
              { text: 'Community mgmt (Sun–Thu)', order: 4 },
              { text: 'Instagram & Facebook', order: 5 },
            ]},
          },
          {
            label: 'Advanced', order: 2, featured: true,
            pricing: { create: [{ model: 'monthly', price: 550 }] },
            features: { create: [
              { text: 'Everything in Basic', order: 1 },
              { text: '+ TikTok', order: 2 },
              { text: '3 active ads/day', order: 3 },
              { text: '26 stories/mo', order: 4 },
              { text: 'Performance report', order: 5 },
            ]},
          },
          {
            label: 'Premium', order: 3,
            pricing: { create: [{ model: 'monthly', price: 850 }] },
            features: { create: [
              { text: 'Everything in Advanced', order: 1 },
              { text: '+ LinkedIn, YouTube, WhatsApp', order: 2 },
              { text: '3 posts + 2 reels/week', order: 3 },
              { text: 'Full digital funnel', order: 4 },
              { text: 'Monthly strategy session', order: 5 },
            ]},
          },
        ],
      },
    },
  })

  const multimedia = await createServiceOnce(db, {
    data: {
      categoryId: smMm.id,
      name: 'Multimedia Production',
      description: 'Photo/video shoots, reels, stories, editing & motion graphics',
      pricingType: 'monthly',
      serviceType: 'individual',
      order: 2,
      tiers: {
        create: [
          {
            label: 'Basic', order: 1,
            pricing: { create: [{ model: 'monthly', price: 300 }] },
            features: { create: [
              { text: '1 shoot/mo up to 3hrs', order: 1 },
              { text: 'Photo + video editing', order: 2 },
              { text: '4 reels/mo', order: 3 },
              { text: 'Story content', order: 4 },
            ]},
          },
          {
            label: 'Advanced', order: 2, featured: true,
            pricing: { create: [{ model: 'monthly', price: 400 }] },
            features: { create: [
              { text: '1 shoot/mo up to 4hrs', order: 1 },
              { text: '2 reels/week', order: 2 },
              { text: 'Advanced editing', order: 3 },
              { text: 'Motion graphics basics', order: 4 },
            ]},
          },
          {
            label: 'Premium', order: 3,
            pricing: { create: [{ model: 'monthly', price: 750 }] },
            features: { create: [
              { text: '2 shoots/mo', order: 1 },
              { text: 'Podcast sessions', order: 2 },
              { text: '2 reels/week + 10 stories/mo', order: 3 },
              { text: 'Full motion graphics', order: 4 },
              { text: 'Podcast distribution ready', order: 5 },
            ]},
          },
        ],
      },
    },
  })

  // 2. SAIO
  const saio = await db.category.upsert({
    where: { slug: 'saio' },
    update: {},
    create: { name: 'SAIO — Search Engine & AI Optimization', slug: 'saio', order: 2 },
  })

  await createServiceOnce(db, {
    data: {
      categoryId: saio.id,
      name: 'Visibility (SEO)',
      description: 'Technical SEO, on-page optimisation, local SEO',
      pricingType: 'monthly',
      serviceType: 'individual',
      order: 1,
      tiers: {
        create: [
          { label: 'Basic', order: 1, pricing: { create: [{ model: 'monthly', price: 250 }] }, features: { create: [{ text: 'Technical SEO audit', order: 1 }, { text: 'On-page optimisation', order: 2 }, { text: 'Up to 10 pages/mo', order: 3 }, { text: 'Monthly report', order: 4 }] } },
          { label: 'Advanced', order: 2, featured: true, pricing: { create: [{ model: 'monthly', price: 487.50 }] }, features: { create: [{ text: 'Everything in Basic', order: 1 }, { text: 'Local SEO', order: 2 }, { text: 'Up to 25 pages/mo', order: 3 }, { text: 'Schema markup', order: 4 }, { text: 'Core Web Vitals', order: 5 }] } },
          { label: 'Premium', order: 3, pricing: { create: [{ model: 'monthly', price: 725 }] }, features: { create: [{ text: 'Everything in Advanced', order: 1 }, { text: 'Unlimited pages/mo', order: 2 }, { text: 'Enterprise technical SEO', order: 3 }, { text: 'Advanced reporting', order: 4 }, { text: 'Competitor analysis', order: 5 }] } },
        ],
      },
    },
  })

  await createServiceOnce(db, {
    data: {
      categoryId: saio.id,
      name: 'Authority (Link Building)',
      description: 'Backlinks, authority articles, AI-assisted content for E-E-A-T',
      pricingType: 'monthly',
      serviceType: 'individual',
      order: 2,
      tiers: {
        create: [
          { label: 'Basic', order: 1, pricing: { create: [{ model: 'monthly', price: 350 }] }, features: { create: [{ text: 'Up to 5 backlinks/mo', order: 1 }, { text: '2 authority articles/mo', order: 2 }, { text: 'Basic citation building', order: 3 }] } },
          { label: 'Advanced', order: 2, featured: true, pricing: { create: [{ model: 'monthly', price: 475 }] }, features: { create: [{ text: 'Up to 12 backlinks/mo', order: 1 }, { text: '4 authority articles/mo', order: 2 }, { text: 'Advanced citations', order: 3 }, { text: 'Domain authority monitoring', order: 4 }] } },
          { label: 'Premium', order: 3, pricing: { create: [{ model: 'monthly', price: 600 }] }, features: { create: [{ text: 'Up to 20 backlinks/mo', order: 1 }, { text: '6 authority articles/mo', order: 2 }, { text: 'Premium placements', order: 3 }, { text: 'Full authority strategy', order: 4 }] } },
        ],
      },
    },
  })

  await createServiceOnce(db, {
    data: {
      categoryId: saio.id,
      name: 'Traffic Acquisition (SEM & Ads)',
      description: 'Search ads, display ads, remarketing (ad spend billed separately)',
      pricingType: 'monthly',
      serviceType: 'individual',
      order: 3,
      tiers: {
        create: [
          { label: 'Basic', order: 1, pricing: { create: [{ model: 'monthly', price: 400 }] }, features: { create: [{ text: 'Google Search Ads management', order: 1 }, { text: 'Up to 2 campaigns', order: 2 }, { text: 'Monthly performance report', order: 3 }, { text: 'Ad spend not included', order: 4 }] } },
          { label: 'Advanced', order: 2, featured: true, pricing: { create: [{ model: 'monthly', price: 550 }] }, features: { create: [{ text: 'Everything in Basic', order: 1 }, { text: '+ Display Ads', order: 2 }, { text: 'Up to 5 campaigns', order: 3 }, { text: 'Remarketing setup', order: 4 }, { text: 'A/B testing', order: 5 }] } },
          { label: 'Premium', order: 3, pricing: { create: [{ model: 'monthly', price: 700 }] }, features: { create: [{ text: 'Everything in Advanced', order: 1 }, { text: '+ Social remarketing', order: 2 }, { text: 'Unlimited campaigns', order: 3 }, { text: 'Full funnel tracking', order: 4 }, { text: 'Conversion optimisation', order: 5 }] } },
        ],
      },
    },
  })

  // 3. Content Marketing
  const contentCat = await db.category.upsert({
    where: { slug: 'content-marketing' },
    update: {},
    create: { name: 'Content Marketing', slug: 'content-marketing', order: 3 },
  })

  await createServiceOnce(db, {
    data: {
      categoryId: contentCat.id,
      name: 'Content Marketing Packages',
      description: 'Full content strategy & production. 6-month commitment.',
      pricingType: 'monthly',
      serviceType: 'combined',
      order: 1,
      tiers: {
        create: [
          { label: 'Basic', order: 1, combinedValue: 1800, saves: 90, commitment: '6-month minimum', pricing: { create: [{ model: 'monthly', price: 1710 }] }, features: { create: [{ text: 'Advanced Social Media Marketing', order: 1 }, { text: 'Advanced Multimedia Production', order: 2 }, { text: 'Basic Authority (SAIO)', order: 3 }, { text: 'Social Content Strategy', order: 4 }, { text: 'Basic Email Marketing', order: 5 }] } },
          { label: 'Advanced', order: 2, featured: true, combinedValue: 3000, saves: 300, commitment: '6-month minimum', pricing: { create: [{ model: 'monthly', price: 2700 }] }, features: { create: [{ text: 'Premium Social Media Marketing', order: 1 }, { text: 'Premium Multimedia Production', order: 2 }, { text: 'Basic SAIO Full Suite', order: 3 }, { text: 'SEO Content Strategy', order: 4 }, { text: 'Advanced Email Marketing', order: 5 }, { text: 'Basic Email Lead Data Cultivation', order: 6 }] } },
          { label: 'Premium', order: 3, combinedValue: 4200, saves: 550, commitment: '6-month minimum', pricing: { create: [{ model: 'monthly', price: 3650 }] }, features: { create: [{ text: 'Premium Social Media Marketing', order: 1 }, { text: 'Premium Multimedia Production', order: 2 }, { text: 'Advanced SAIO Full Suite', order: 3 }, { text: 'SEO + GAO Content Strategy', order: 4 }, { text: 'Premium Email Marketing', order: 5 }, { text: 'Advanced Email Lead Data Cultivation', order: 6 }] } },
        ],
      },
    },
  })

  // Content add-ons as individual services
  const addons = [
    { name: 'Email Lead Data Cultivation – Basic', order: 2, price: 250 },
    { name: 'Email Lead Data Cultivation – Advanced', order: 3, price: 550 },
    { name: 'Email Lead Data Cultivation – Premium', order: 4, price: 800 },
    { name: 'Local Link Building', order: 5, price: 415 },
    { name: 'Citation Building', order: 6, price: 365 },
    { name: 'Basic Domains & Emails', order: 7, price: 15 },
    { name: 'Advanced Domains & Emails', order: 8, price: 25 },
  ]
  for (const addon of addons) {
    await createServiceOnce(db, {
      data: {
        categoryId: contentCat.id,
        name: addon.name,
        description: 'Add-on service',
        pricingType: 'monthly',
        serviceType: 'individual',
        order: addon.order,
        tiers: {
          create: [{ label: 'Standard', order: 1, pricing: { create: [{ model: 'monthly', price: addon.price }] }, features: { create: [] } }],
        },
      },
    })
  }

  // 4. Holistic Digital Marketing
  const holisticCat = await db.category.upsert({
    where: { slug: 'holistic' },
    update: {},
    create: { name: 'Holistic Digital Marketing', slug: 'holistic', order: 4 },
  })

  const holisticServices = [
    {
      name: '360 Digital Marketing',
      description: 'Full-funnel marketing across all digital channels',
      order: 1,
      tiers: [
        { label: 'Basic', order: 1, combinedValue: 2737, saves: 137, commitment: '6-month minimum', price: 2600, features: ['Basic Content Marketing', 'Website Managed License', 'Hosting Management', 'Up to 3 channels', 'Up to 1 funnel', 'Up to 10 touchpoints'] },
        { label: 'Advanced', order: 2, featured: true, combinedValue: 5447, saves: 547, commitment: '6-month minimum', price: 4900, features: ['Advanced Content Marketing', 'Website + App Managed License', 'Hosting Management', 'Up to 6 channels', 'Up to 3 funnels', 'Up to 25 touchpoints'] },
        { label: 'Premium', order: 3, combinedValue: 7585, saves: 785, commitment: '6-month minimum', price: 6800, features: ['Premium Content Marketing', 'Platform + App Managed License', 'Hosting Management', 'Up to 10 channels', 'Up to 6 funnels', 'Up to 50 touchpoints'] },
      ],
    },
    {
      name: 'B2C2B Marketing',
      description: 'Consumer-to-business funnel strategy',
      order: 2,
      tiers: [
        { label: 'Basic', order: 1, price: 2800, features: ['Consumer-facing content', 'Up to 2 consumer channels', 'B2B conversion triggers', 'B2B lead capture', 'Managed License + Hosting'] },
        { label: 'Advanced', order: 2, featured: true, price: 5200, features: ['Dual-track content', 'Up to 4 consumer channels', 'B2B nurturing', 'B2B content & outreach', 'Dual-audience reporting'] },
        { label: 'Premium', order: 3, price: 7500, features: ['Full dual-pipeline strategy', 'Up to 6 consumer channels', 'Sales & marketing alignment', 'Funnel optimisation', 'Comprehensive reporting'] },
      ],
    },
    {
      name: 'Brand Advocacy Marketing',
      description: 'Customer & employee advocacy with UGC campaigns',
      order: 3,
      tiers: [
        { label: 'Basic', order: 1, price: 2800, features: ['Customer advocacy program', 'Testimonial & case study pipeline', 'Basic UGC campaigns', 'Up to 2 advocacy channels'] },
        { label: 'Advanced', order: 2, featured: true, price: 5000, features: ['Customer + Employee advocacy', 'Employee content toolkits', 'Intermediate UGC', 'Up to 4 advocacy channels'] },
        { label: 'Premium', order: 3, price: 7500, features: ['Full UGC with rights management', 'Multichannel UGC integration', 'Community seeding & growth', 'Up to 6 advocacy channels'] },
      ],
    },
    {
      name: 'Impact-First Marketing',
      description: 'Purpose-driven marketing for mission-led organisations',
      order: 4,
      tiers: [
        { label: 'Basic', order: 1, price: 2200, features: ['Impact narrative development', 'Cause integration', 'Basic community engagement', 'Up to 2 channels', 'Monthly impact snapshot'] },
        { label: 'Advanced', order: 2, featured: true, price: 4500, features: ['Impact narrative + campaign', 'Creative direction', 'Community engagement strategy', 'Partner outreach', 'Up to 4 channels', 'Quarterly impact report'] },
        { label: 'Premium', order: 3, price: 6800, features: ['Full movement-building strategy', 'Multi-channel execution', 'Strategic partnerships', 'Social impact measurement', 'Up to 6 channels', 'Bi-monthly impact report'] },
      ],
    },
  ]

  for (const svc of holisticServices) {
    await createServiceOnce(db, {
      data: {
        categoryId: holisticCat.id,
        name: svc.name,
        description: svc.description,
        pricingType: 'monthly',
        serviceType: 'combined',
        order: svc.order,
        tiers: {
          create: svc.tiers.map((t) => ({
            label: t.label,
            order: t.order,
            featured: (t as any).featured ?? false,
            combinedValue: (t as any).combinedValue ?? null,
            saves: (t as any).saves ?? null,
            commitment: (t as any).commitment ?? null,
            pricing: { create: [{ model: 'monthly', price: t.price }] },
            features: { create: t.features.map((f, i) => ({ text: f, order: i + 1 })) },
          })),
        },
      },
    })
  }

  // 5. Websites & Apps
  const websCat = await db.category.upsert({
    where: { slug: 'websites' },
    update: {},
    create: { name: 'Websites & Apps', slug: 'websites', order: 5 },
  })

  const webServices = [
    {
      name: 'Informative Website', description: 'Static informational website — bilingual', order: 1,
      tiers: [
        { label: 'Basic', order: 1, desc: 'Up to 7 pages, 5 sections, 2 pillars, 2 functions', oneOff: 400, monthly: 18.89, annual: 16.67 },
        { label: 'Advanced', order: 2, featured: true, desc: 'Up to 25 pages, 10 sections, 4 pillars, 3 functions', oneOff: 650, monthly: 30.69, annual: 27.08 },
        { label: 'Premium', order: 3, desc: 'Up to 49 pages, 15 sections, 8 pillars, 5 functions', oneOff: 900, monthly: 42.50, annual: 37.50 },
      ],
    },
    {
      name: 'Interactive Website', description: 'Dynamic website with interactive features — bilingual', order: 2,
      tiers: [
        { label: 'Basic', order: 1, desc: 'Up to 7 pages, 5 sections, 2 pillars, 7 functions', oneOff: 400, monthly: 18.89, annual: 16.67 },
        { label: 'Advanced', order: 2, featured: true, desc: 'Up to 25 pages, 10 sections, 4 pillars, 10 functions', oneOff: 750, monthly: 35.42, annual: 31.25 },
        { label: 'Premium', order: 3, desc: 'Up to 49 pages, 15 sections, 8 pillars, 15 functions', oneOff: 950, monthly: 44.86, annual: 39.58 },
      ],
    },
    {
      name: 'E-Commerce Website', description: 'Online store with payment gateways — bilingual', order: 3,
      tiers: [
        { label: 'Basic', order: 1, desc: 'Up to 50 products, 1 payment gateway', oneOff: 650, monthly: 30.69, annual: 27.08 },
        { label: 'Advanced', order: 2, featured: true, desc: 'Up to 500 products, 3 payment gateways', oneOff: 950, monthly: 44.86, annual: 39.58 },
        { label: 'Premium', order: 3, desc: 'Unlimited products, 5 payment gateways', oneOff: 1350, monthly: 63.75, annual: 56.25 },
      ],
    },
    {
      name: 'E-Learning Website', description: 'Course delivery website — bilingual', order: 4,
      tiers: [
        { label: 'Basic', order: 1, desc: 'Up to 5 courses', oneOff: 1200, monthly: 56.67, annual: 50.00 },
        { label: 'Advanced', order: 2, featured: true, desc: 'Up to 20 courses', oneOff: 1800, monthly: 85.00, annual: 75.00 },
        { label: 'Premium', order: 3, desc: 'Unlimited courses', oneOff: 2750, monthly: 129.86, annual: 114.58 },
      ],
    },
    {
      name: 'E-Commerce Platform', description: 'Full e-commerce platform with multi-user roles & API integrations', order: 5,
      tiers: [
        { label: 'Basic', order: 1, desc: 'Up to 3 user roles, 0 API integrations', oneOff: 7000, monthly: 420, annual: 396.67 },
        { label: 'Advanced', order: 2, featured: true, desc: 'Up to 5 user roles, 2 API integrations', oneOff: 13000, monthly: 780, annual: 736.67 },
        { label: 'Premium', order: 3, desc: 'Up to 10 user roles, 5 API integrations', oneOff: 19000, monthly: 1140, annual: 1076.67 },
      ],
    },
    {
      name: 'E-Learning Platform', description: 'Full LMS platform with user management & API integrations', order: 6,
      tiers: [
        { label: 'Basic', order: 1, desc: 'Up to 3 user roles, 0 API integrations', oneOff: 9000, monthly: 540, annual: 510 },
        { label: 'Advanced', order: 2, featured: true, desc: 'Up to 5 user roles, 2 API integrations', oneOff: 17000, monthly: 1020, annual: 963.33 },
        { label: 'Premium', order: 3, desc: 'Up to 10 user roles, 5 API integrations', oneOff: 25000, monthly: 1500, annual: 1416.67 },
      ],
    },
    {
      name: 'Digital Portal', description: 'Enterprise portal with user roles & API integrations', order: 7,
      tiers: [
        { label: 'Basic', order: 1, desc: 'Up to 3 user roles, 0 API integrations', oneOff: 15000, monthly: 900, annual: 850 },
        { label: 'Advanced', order: 2, featured: true, desc: 'Up to 5 user roles, 2 API integrations', oneOff: 25000, monthly: 1500, annual: 1416.67 },
        { label: 'Premium', order: 3, desc: 'Up to 10 user roles, 5 API integrations', oneOff: 35000, monthly: 2100, annual: 1983.33 },
      ],
    },
  ]

  for (const svc of webServices) {
    await createServiceOnce(db, {
      data: {
        categoryId: websCat.id,
        name: svc.name,
        description: svc.description,
        pricingType: 'both',
        serviceType: 'individual',
        order: svc.order,
        tiers: {
          create: svc.tiers.map((t) => ({
            label: t.label,
            order: t.order,
            featured: (t as any).featured ?? false,
            pricing: {
              create: [
                { model: 'one-off', price: t.oneOff },
                { model: 'managed-monthly', price: t.monthly },
                { model: 'managed-annual', price: t.annual },
              ],
            },
            features: { create: [{ text: t.desc, order: 1 }] },
          })),
        },
      },
    })
  }

  // 6. Arts & Creatives
  const artsCat = await db.category.upsert({
    where: { slug: 'arts' },
    update: {},
    create: { name: 'Arts & Creatives', slug: 'arts', order: 6 },
  })

  const artsServices = [
    {
      name: 'Branding', description: 'Strategic brand-building: naming, positioning, visual identity, brand book', order: 1,
      tiers: [
        { label: 'Basic', order: 1, price: 650, features: ['Brand naming', 'Positioning statement', 'Logo suite', 'Color palette', 'Brand book (Basic)', '2 revision rounds'] },
        { label: 'Advanced', order: 2, featured: true, price: 1200, features: ['Everything in Basic', 'Tagline', 'Brand personality & tone of voice', 'Key messages', 'Brand book (Advanced)', '3 revision rounds'] },
        { label: 'Premium', order: 3, price: 2200, features: ['Everything in Advanced', 'Vision, mission & values', 'Full brand strategy', 'Basic Brand Kit included', 'Brand book (Full)', '4 revision rounds'] },
      ],
    },
    {
      name: 'Brand Kit', description: 'Technical brand system — logo, typography, design assets, brand book', order: 2,
      tiers: [
        { label: 'Basic', order: 1, price: 650, features: ["Logo suite & variants", "Color palette with usage rules", "Brand do's and don'ts", "Brand book (Basic)"] },
        { label: 'Advanced', order: 2, featured: true, price: 1200, features: ['Everything in Basic', 'Typography system', 'Stationery design', 'Social media profile assets', 'Packaging design', 'Brand book (Advanced)'] },
        { label: 'Premium', order: 3, price: 2100, features: ['Everything in Advanced', 'Motion assets (animated logo)', 'Uniforms & kits design', 'Branded UI/UX included', 'Brand book (Full)'] },
      ],
    },
    {
      name: 'Creative Direction', description: 'Upstream ideation — concepts, mood boards, creative briefs', order: 3,
      tiers: [
        { label: 'Basic', order: 1, price: 250, features: ['Single asset direction', '1 concept direction', 'Creative brief', '1 revision round'] },
        { label: 'Advanced', order: 2, featured: true, price: 550, features: ['Multi-asset campaign', '2 concept directions', 'Creative brief + mood board', 'Content matrix', '2 revision rounds'] },
        { label: 'Premium', order: 3, price: 1100, features: ['Full campaign concept', '3 concept directions', 'Brief + mood board + content matrix', 'Visual direction guide', '3 revision rounds'] },
      ],
    },
    {
      name: 'Branded UI/UX', description: 'Interface design following brand guidelines', order: 4,
      tiers: [
        { label: 'Basic', order: 1, price: 400, features: ['Up to 5 screens', 'Brand-aligned design', '2 revision rounds'] },
        { label: 'Advanced', order: 2, featured: true, price: 850, features: ['Up to 15 screens', 'Interactive prototype', 'Component library', '3 revision rounds'] },
        { label: 'Premium', order: 3, price: 1600, features: ['Up to 30 screens', 'Full design system', 'Developer handoff', '4 revision rounds'] },
      ],
    },
    {
      name: '2D Animation', description: 'Motion graphics, explainer videos & animated content', order: 5,
      tiers: [
        { label: 'Basic', order: 1, price: 350, features: ['Up to 30 seconds', 'Simple motion graphics', 'Script not included'] },
        { label: 'Advanced', order: 2, featured: true, price: 650, features: ['Up to 60 seconds', 'Character animation', 'Sound design included'] },
        { label: 'Premium', order: 3, price: 1100, features: ['Up to 2 minutes', 'Full explainer video', 'Script + voiceover + sound design'] },
      ],
    },
    {
      name: '3D Animation', description: '3D modelling, rendering & animation', order: 6,
      tiers: [
        { label: 'Basic', order: 1, price: 1900, features: ['Up to 30 seconds', 'Basic 3D modelling', 'Rendered scenes'] },
        { label: 'Advanced', order: 2, featured: true, price: 2500, features: ['Up to 60 seconds', 'Advanced modelling + texturing', 'Character animation'] },
        { label: 'Premium', order: 3, price: 3500, features: ['Up to 2 minutes', 'Photorealistic rendering', 'Full production pipeline'] },
      ],
    },
    {
      name: 'Presentation Design', description: 'Branded presentation decks — PowerPoint / Keynote', order: 7,
      tiers: [
        { label: 'Basic', order: 1, price: 150, features: ['Up to 10 slides', 'Standard template', 'Up to 3 infographic layouts', '2 revision rounds'] },
        { label: 'Advanced', order: 2, featured: true, price: 320, features: ['Up to 25 slides', 'Custom template', 'Up to 8 infographic layouts', 'Slide animations', '2 revision rounds'] },
        { label: 'Premium', order: 3, price: 600, features: ['Up to 50 slides', 'Full custom design', 'Infographics + illustrations', 'Advanced animations', '3 revision rounds'] },
      ],
    },
  ]

  for (const svc of artsServices) {
    await createServiceOnce(db, {
      data: {
        categoryId: artsCat.id,
        name: svc.name,
        description: svc.description,
        pricingType: 'one-off',
        serviceType: 'individual',
        order: svc.order,
        tiers: {
          create: svc.tiers.map((t) => ({
            label: t.label,
            order: t.order,
            featured: (t as any).featured ?? false,
            pricing: { create: [{ model: 'one-off', price: t.price }] },
            features: { create: t.features.map((f, i) => ({ text: f, order: i + 1 })) },
          })),
        },
      },
    })
  }

  // 7. Consulting & Strategy
  const consultingCat = await db.category.upsert({
    where: { slug: 'consulting' },
    update: {},
    create: { name: 'Consulting & Strategy', slug: 'consulting', order: 7 },
  })

  await createServiceOnce(db, {
    data: {
      categoryId: consultingCat.id,
      name: 'Digital Marketing Strategy Plan',
      description: 'Complete digital marketing strategy document — market research, audience, channels, plan',
      pricingType: 'one-off',
      serviceType: 'individual',
      order: 1,
      tiers: {
        create: [
          { label: 'Basic', order: 1, pricing: { create: [{ model: 'one-off', price: 1800 }] }, features: { create: [{ text: 'Market overview', order: 1 }, { text: 'Audience personas (up to 2)', order: 2 }, { text: 'Channel recommendations', order: 3 }, { text: '3-month roadmap', order: 4 }] } },
          { label: 'Advanced', order: 2, featured: true, pricing: { create: [{ model: 'one-off', price: 3500 }] }, features: { create: [{ text: 'Full market research', order: 1 }, { text: 'Audience personas (up to 5)', order: 2 }, { text: 'Multi-channel strategy', order: 3 }, { text: 'Competitor analysis', order: 4 }, { text: '6-month roadmap', order: 5 }] } },
          { label: 'Premium', order: 3, pricing: { create: [{ model: 'one-off', price: 6500 }] }, features: { create: [{ text: 'Enterprise strategy', order: 1 }, { text: 'Full competitive intelligence', order: 2 }, { text: 'All-channel plan', order: 3 }, { text: 'Annual roadmap', order: 4 }, { text: 'Quarterly review sessions', order: 5 }] } },
        ],
      },
    },
  })

  await createServiceOnce(db, {
    data: {
      categoryId: consultingCat.id,
      name: 'Time-Based Consulting',
      description: 'Strategic, creative or technical consulting — billed by hour or day',
      pricingType: 'hourly',
      serviceType: 'individual',
      order: 2,
      tiers: {
        create: [
          { label: 'Strategic Consulting', order: 1, pricing: { create: [{ model: 'hourly', price: 85 }] }, features: { create: [{ text: 'Half day: 323 JOD', order: 1 }, { text: 'Full day: 612 JOD', order: 2 }] } },
          { label: 'Creative Consulting', order: 2, pricing: { create: [{ model: 'hourly', price: 70 }] }, features: { create: [{ text: 'Half day: 266 JOD', order: 1 }, { text: 'Full day: 504 JOD', order: 2 }] } },
          { label: 'Technical Consulting', order: 3, pricing: { create: [{ model: 'hourly', price: 95 }] }, features: { create: [{ text: 'Half day: 361 JOD', order: 1 }, { text: 'Full day: 684 JOD', order: 2 }] } },
        ],
      },
    },
  })

  console.log('✓ 7 categories and their services in place')

  // ─── Bundles ──────────────────────────────────────────────────────────────

  const bundles = [
    {
      name: 'Brand Launch Bundle',
      tagline: 'Everything a new business needs to launch with confidence',
      icon: '🚀',
      tag: 'One-Off',
      tagColor: '#DF1F26',
      cycles: ['one-off'],
      items: [
        { label: 'Advanced Branding', price: 1200, type: 'one-off', order: 1 },
        { label: 'Advanced Brand Kit', price: 1200, type: 'one-off', order: 2 },
        { label: 'Advanced Informative Website', price: 650, type: 'one-off', order: 3 },
        { label: 'Advanced Social Media Marketing (first month)', price: 550, type: 'one-off', order: 4 },
      ],
      pricing: { originalPrice: 3600, bundlePrice: 3300, savings: 300, oneOffPrice: 3300 },
    },
    {
      name: 'Digital Starter Bundle',
      tagline: 'Online presence with ongoing support for SMEs',
      icon: '💡',
      tag: 'Monthly',
      tagColor: '#4EC3C9',
      cycles: ['monthly', 'annual'],
      items: [
        { label: 'Basic Informative Website (Managed)', price: 18.89, type: 'monthly', order: 1 },
        { label: 'Basic Social Media Marketing', price: 350, type: 'monthly', order: 2 },
        { label: 'Basic Multimedia Production', price: 300, type: 'monthly', order: 3 },
        { label: 'Basic SAIO Visibility', price: 250, type: 'monthly', order: 4 },
      ],
      pricing: { originalPrice: 918.89, bundlePrice: 850, annualMonthly: 765, annualSavingsPerMonth: 85, savings: 68.89, commitment: '6-month minimum' },
    },
    {
      name: 'Growth Bundle',
      tagline: 'Scale with content, SEO and email for growing businesses',
      icon: '📈',
      tag: 'Monthly',
      tagColor: '#4EC3C9',
      featured: true,
      cycles: ['monthly', 'annual'],
      items: [
        { label: 'Advanced Content Marketing', price: 2700, type: 'monthly', order: 1 },
        { label: 'Advanced SAIO Visibility', price: 487.50, type: 'monthly', order: 2 },
        { label: 'Advanced SAIO Authority', price: 475, type: 'monthly', order: 3 },
        { label: 'Advanced SAIO Traffic Acquisition', price: 550, type: 'monthly', order: 4 },
        { label: 'Advanced Domains & Emails', price: 25, type: 'monthly', order: 5 },
      ],
      pricing: { originalPrice: 4237.50, bundlePrice: 3900, annualMonthly: 3510, annualSavingsPerMonth: 390, savings: 337.50, commitment: '6-month minimum' },
    },
    {
      name: 'Full Creative Production Bundle',
      tagline: 'Complete brand identity + ongoing creative content',
      icon: '🎨',
      tag: 'One-Off + Monthly',
      tagColor: '#0F6E56',
      cycles: ['monthly', 'annual'],
      items: [
        { label: 'Premium Branding', price: 2200, type: 'one-off', order: 1 },
        { label: 'Premium Brand Kit', price: 2100, type: 'one-off', order: 2 },
        { label: 'Advanced Creative Direction', price: 550, type: 'monthly', order: 3 },
        { label: 'Advanced Multimedia Production', price: 400, type: 'monthly', order: 4 },
      ],
      pricing: { oneOffPrice: 4050, monthlyPrice: 900, annualMonthly: 810, annualSavingsPerMonth: 90, savings: 300 },
    },
    {
      name: 'E-Commerce Launch Bundle',
      tagline: 'Full online store with marketing engine',
      icon: '🛒',
      tag: 'One-Off + Monthly',
      tagColor: '#0F6E56',
      cycles: ['monthly', 'annual'],
      items: [
        { label: 'Advanced E-Commerce Platform (One-Off)', price: 13000, type: 'one-off', order: 1 },
        { label: 'Advanced E-Commerce App (One-Off)', price: 8000, type: 'one-off', order: 2 },
        { label: 'Advanced Social Media Marketing', price: 550, type: 'monthly', order: 3 },
        { label: 'Basic SAIO Traffic Acquisition', price: 400, type: 'monthly', order: 4 },
        { label: 'Advanced Platform Hosting Management', price: 410, type: 'monthly', order: 5 },
      ],
      pricing: { oneOffPrice: 21000, monthlyPrice: 1360, annualMonthly: 1224, annualSavingsPerMonth: 136, savings: 0 },
    },
    {
      name: 'Corporate Visibility Bundle',
      tagline: 'Authority, presence & strategic content for established brands',
      icon: '🏢',
      tag: 'Monthly',
      tagColor: '#4EC3C9',
      cycles: ['monthly', 'annual'],
      items: [
        { label: 'Advanced SAIO Visibility', price: 487.50, type: 'monthly', order: 1 },
        { label: 'Advanced SAIO Authority', price: 475, type: 'monthly', order: 2 },
        { label: 'Advanced SAIO Traffic Acquisition', price: 550, type: 'monthly', order: 3 },
        { label: 'Premium Social Media Marketing', price: 850, type: 'monthly', order: 4 },
        { label: 'Advanced Multimedia Production', price: 400, type: 'monthly', order: 5 },
      ],
      pricing: { originalPrice: 3162.50, bundlePrice: 2950, annualMonthly: 2655, annualSavingsPerMonth: 295, savings: 212.50, commitment: '6-month minimum' },
    },
  ]

  for (const bundle of bundles) {
    await createBundleOnce(db, {
      data: {
        name: bundle.name,
        tagline: bundle.tagline,
        icon: bundle.icon,
        tag: bundle.tag,
        tagColor: bundle.tagColor,
        featured: bundle.featured ?? false,
        active: true,
        cycles: bundle.cycles,
        items: { create: bundle.items },
        pricing: { create: bundle.pricing },
      },
    })
  }

  console.log('✓ 6 bundles in place')
  console.log(`\n✅ Database seeded successfully! Services + bundles: ${seedSummary()}`)
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await db.$disconnect()
  })
