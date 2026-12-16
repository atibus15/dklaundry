import "server-only";
import { cache } from "react";
import { prisma } from "./db";
import { activePromotions } from "./orders";
import { getAllSettings } from "./settings";

/** Everything the public layout needs (cached per request). */
export const getSiteData = cache(async () => {
  const settings = await getAllSettings();
  return { settings };
});

export const getPublicServices = cache(async () =>
  prisma.service.findMany({ where: { isActive: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
);

export const getPublishedTestimonials = cache(async () =>
  prisma.testimonial.findMany({ where: { isPublished: true }, orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }] }),
);

export const getPublishedFaqs = cache(async () =>
  prisma.faq.findMany({ where: { isPublished: true }, orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] }),
);

export const getWebsitePromotions = cache(async () =>
  (await activePromotions()).filter((p) => p.showOnWebsite),
);

export const getActiveAreas = cache(async () =>
  prisma.serviceArea.findMany({ where: { isActive: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
);
