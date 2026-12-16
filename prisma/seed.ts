/**
 * Seed script. Idempotent: safe to run on every deploy.
 *
 * Seeds only facts supplied by the business (name, address, coordinates,
 * mobile number, Facebook page name, tagline, the three services) plus
 * structural data: the barangays of Santa Ana (INACTIVE until the owner
 * enables coverage), notification templates and a few FAQs that describe
 * how the website works. No prices, fees, hours, or testimonials are seeded.
 */
import { PrismaClient, type Prisma } from "@prisma/client";
import bcrypt from "bcryptjs";
import { DEFAULT_TEMPLATES } from "../src/lib/notifications/templates";
import { SETTINGS_SCHEMAS } from "../src/lib/settings-schema";

const prisma = new PrismaClient();

const SANTA_ANA_BARANGAYS = [
  "Batu-Parada",
  "Casagan",
  "Casambalangan",
  "Centro (Poblacion)",
  "Diora-Zinungan",
  "Dungeg",
  "Kapanikian",
  "Marede",
  "Palawig",
  "Patunungan",
  "Rapuli (Punti)",
  "San Vicente (Fort)",
  "Santa Clara",
  "Santa Cruz",
  "Tangatan",
  "Visitacion (Poblacion)",
];

const SERVICES = [
  {
    slug: "wash-dry-fold",
    name: "Washing, Dry and Fold",
    shortDescription: "Professional laundry cleaning, drying, and neatly folding clothes.",
    description:
      "Professional laundry cleaning, drying, and neatly folding clothes, ensuring freshness and convenience. Drop off your laundry or book a pickup, and get it back clean, dry and neatly folded.",
    features: ["Washed and dried", "Neatly folded", "Ready to put away"],
    icon: "washing-machine",
    // Business-supplied rate: PHP 210 per load, 1 load = up to 7 kg.
    pricingType: "PER_LOAD" as const,
    price: 210,
    kgPerLoad: 7,
    unitLabel: "load",
    isBookable: true,
    sortOrder: 1,
  },
  {
    slug: "ironing",
    name: "Ironing",
    shortDescription: "Professional ironing to keep clothes neat, smooth, and ready to wear.",
    description:
      "Professional ironing services to keep clothes neat, smooth, and ready to wear. Ideal for uniforms, office wear and clothes for special occasions.",
    features: ["Crisp, smooth finish", "Ready to wear"],
    icon: "shirt",
    pricingType: "PER_ITEM" as const,
    unitLabel: "piece",
    isBookable: true,
    sortOrder: 2,
  },
  {
    slug: "pickup-and-delivery",
    name: "Pick Up and Delivery",
    shortDescription: "Convenient doorstep laundry collection and delivery.",
    description:
      "Convenient doorstep laundry collection and delivery within supported service areas. Choose pickup and delivery when you book; fees depend on your barangay.",
    features: ["Doorstep collection", "Doorstep delivery", "Within supported barangays"],
    icon: "truck",
    pricingType: "FIXED" as const,
    unitLabel: "trip",
    isBookable: false, // charged as pickup/delivery fees per barangay
    sortOrder: 3,
  },
];

const FAQS = [
  {
    question: "Do I need to create an account to book?",
    answer: "No. Just fill in the booking form with your name, mobile number and address. You will get a booking reference number right away.",
  },
  {
    question: "How do I track my laundry?",
    answer: "Go to the Track Order page and enter your booking reference number and the mobile number you used when booking.",
  },
  {
    question: "How is the final price computed?",
    answer: "Your laundry is weighed and counted at the shop. The final charge is based on the actual weight or number of items, plus any pickup or delivery fee for your barangay.",
  },
  {
    question: "Which areas do you pick up from and deliver to?",
    answer: "The barangays we currently serve are listed in the booking form. If yours is not listed, you can still drop off your laundry at the shop, or contact us.",
  },
  {
    question: "What payment methods do you accept?",
    answer: "You can pay with cash, GCash, Maya or bank transfer.",
  },
];

async function seedSettings() {
  for (const [key, schema] of Object.entries(SETTINGS_SCHEMAS)) {
    const existing = await prisma.setting.findUnique({ where: { key } });
    if (!existing) {
      await prisma.setting.create({ data: { key, value: schema.parse({}) as Prisma.InputJsonValue } });
    }
  }
}

async function seedAdmin() {
  const count = await prisma.user.count();
  if (count > 0) return;
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) {
    console.warn("⚠  No users exist and ADMIN_EMAIL / ADMIN_PASSWORD are not set. Run `npm run admin:create` to add one.");
    return;
  }
  if (password.length < 10 || !/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/\d/.test(password)) {
    throw new Error(
      `ADMIN_PASSWORD in .env is too weak (${password.length} characters). Use at least 10 characters with upper-case, lower-case letters and a number, then run: docker compose up -d`,
    );
  }
  await prisma.user.create({
    data: {
      email,
      name: process.env.ADMIN_NAME || "Shop Owner",
      passwordHash: await bcrypt.hash(password, 12),
      role: "OWNER",
    },
  });
  console.log(`✔ Created OWNER account ${email}`);
}

async function main() {
  await seedSettings();

  for (const s of SERVICES) {
    await prisma.service.upsert({ where: { slug: s.slug }, create: s, update: {} });
  }

  for (const [i, name] of SANTA_ANA_BARANGAYS.entries()) {
    await prisma.serviceArea.upsert({
      where: { name },
      create: { name, isActive: false, sortOrder: i + 1 },
      update: {},
    });
  }

  for (const t of DEFAULT_TEMPLATES) {
    await prisma.notificationTemplate.upsert({ where: { event: t.event }, create: t, update: {} });
  }

  if ((await prisma.faq.count()) === 0) {
    await prisma.faq.createMany({ data: FAQS.map((f, i) => ({ ...f, sortOrder: i + 1 })) });
  }

  await seedAdmin();
  console.log("✔ Seed complete");
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
