"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ActionError, adminAction, type ActionState } from "@/lib/actions";
import { audit } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { normalizePhMobile } from "@/lib/phone";
import {
  businessSchema,
  getSetting,
  homepageSchema,
  hoursSchema,
  legalSchema,
  saveSetting,
  seoSchema,
} from "@/lib/settings";
import { deleteUpload, imageFromForm } from "@/lib/uploads";
import { checkbox, optionalNumber, optionalText, requiredNumber, requiredText } from "@/lib/validation/common";

function refreshSite() {
  revalidatePath("/", "layout");
}

/** Replace/remove an uploaded image field; returns the resulting URL. */
async function handleImage(fd: FormData, field: string, prefix: string, current: string): Promise<string> {
  const uploaded = await imageFromForm(fd, field, prefix);
  if (uploaded || fd.get(`${field}Remove`) === "on") {
    await deleteUpload(current);
    return uploaded ?? "";
  }
  return current;
}

function zodToFieldErrors(error: z.ZodError) {
  return Object.fromEntries(error.issues.map((i) => [i.path.join("."), i.message]));
}

// ─── Business info ────────────────────────────────────────────────────

const businessForm = z.object({}).passthrough();

export async function saveBusinessAction(_: ActionState, fd: FormData) {
  return adminAction("content:manage", businessForm, fd, async (raw, user) => {
    const current = await getSetting("business");
    const mobile = normalizePhMobile(String(raw.mobile ?? ""));
    if (!mobile) throw new ActionError("Enter a valid PH mobile number.", { mobile: "Invalid mobile number" });
    const parsed = businessSchema.safeParse({ ...current, ...raw, mobile, logoUrl: current.logoUrl });
    if (!parsed.success) throw new ActionError("Please fix the highlighted fields.", zodToFieldErrors(parsed.error));
    const logoUrl = await handleImage(fd, "logo", "logo", current.logoUrl);
    await saveSetting("business", { ...parsed.data, logoUrl });
    await audit(user.id, "update", "Setting", "business");
    refreshSite();
    return "Business information saved.";
  });
}

// ─── Hours ────────────────────────────────────────────────────────────

export async function saveHoursAction(_: ActionState, fd: FormData) {
  return adminAction("content:manage", z.object({ configured: checkbox, note: optionalText(300) }), fd, async (d, user) => {
    const days = [0, 1, 2, 3, 4, 5, 6].map((day) => ({
      day,
      closed: fd.get(`closed_${day}`) === "on",
      open: String(fd.get(`open_${day}`) || "08:00"),
      close: String(fd.get(`close_${day}`) || "17:00"),
    }));
    for (const day of days) {
      if (!day.closed && day.close <= day.open) {
        throw new ActionError("Closing time must be after opening time.", { [`close_${day.day}`]: "Must be after opening" });
      }
    }
    const parsed = hoursSchema.safeParse({ configured: d.configured, days, note: d.note ?? "" });
    if (!parsed.success) throw new ActionError("Please enter valid times (HH:MM).", zodToFieldErrors(parsed.error));
    await saveSetting("hours", parsed.data);
    await audit(user.id, "update", "Setting", "hours");
    refreshSite();
    return "Operating hours saved.";
  });
}

// ─── Homepage & about ─────────────────────────────────────────────────

function featureRows(fd: FormData, prefix: string, max: number) {
  const rows = [];
  for (let i = 0; i < max; i++) {
    const title = String(fd.get(`${prefix}_title_${i}`) ?? "").trim();
    if (!title) continue;
    rows.push({ title, text: String(fd.get(`${prefix}_text_${i}`) ?? "").trim(), icon: String(fd.get(`${prefix}_icon_${i}`) ?? "sparkles") });
  }
  return rows;
}

export async function saveHomepageAction(_: ActionState, fd: FormData) {
  return adminAction("content:manage", z.object({}).passthrough(), fd, async (raw, user) => {
    const current = await getSetting("homepage");
    const candidate = {
      ...current,
      announcement: raw.announcement ?? "",
      heroEyebrow: raw.heroEyebrow ?? "",
      heroTitle: raw.heroTitle,
      heroSubtitle: raw.heroSubtitle ?? "",
      introTitle: raw.introTitle ?? "",
      introText: raw.introText ?? "",
      whyChoose: featureRows(fd, "why", 8),
      commercialTitle: raw.commercialTitle ?? "",
      commercialText: raw.commercialText ?? "",
      commercialSegments: String(raw.commercialSegments ?? "").split(",").map((s) => s.trim()).filter(Boolean),
      aboutTitle: raw.aboutTitle ?? "",
      aboutText: raw.aboutText ?? "",
      aboutValues: featureRows(fd, "value", 8),
    };
    const parsed = homepageSchema.safeParse(candidate);
    if (!parsed.success) throw new ActionError("Please fix the highlighted fields.", zodToFieldErrors(parsed.error));
    const heroImageUrl = await handleImage(fd, "heroImage", "hero", current.heroImageUrl);
    const commercialImageUrl = await handleImage(fd, "commercialImage", "commercial", current.commercialImageUrl);
    const aboutImageUrl = await handleImage(fd, "aboutImage", "about", current.aboutImageUrl);
    await saveSetting("homepage", { ...parsed.data, heroImageUrl, commercialImageUrl, aboutImageUrl });
    await audit(user.id, "update", "Setting", "homepage");
    refreshSite();
    return "Homepage content saved.";
  });
}

// ─── SEO ──────────────────────────────────────────────────────────────

export async function saveSeoAction(_: ActionState, fd: FormData) {
  return adminAction("content:manage", z.object({}).passthrough(), fd, async (raw, user) => {
    const current = await getSetting("seo");
    const parsed = seoSchema.safeParse({
      ...current,
      metaTitle: raw.metaTitle,
      metaDescription: raw.metaDescription,
      keywords: String(raw.keywords ?? "").split("\n").map((s) => s.trim()).filter(Boolean),
      gaMeasurementId: String(raw.gaMeasurementId ?? "").trim().toUpperCase(),
      googleVerification: String(raw.googleVerification ?? "").trim(),
      facebookAppId: String(raw.facebookAppId ?? "").trim(),
    });
    if (!parsed.success) throw new ActionError("Please fix the highlighted fields.", zodToFieldErrors(parsed.error));
    const ogImageUrl = await handleImage(fd, "ogImage", "og", current.ogImageUrl);
    await saveSetting("seo", { ...parsed.data, ogImageUrl });
    await audit(user.id, "update", "Setting", "seo");
    refreshSite();
    return "SEO settings saved.";
  });
}

// ─── Legal ────────────────────────────────────────────────────────────

export async function saveLegalAction(_: ActionState, fd: FormData) {
  return adminAction("content:manage", z.object({ termsText: requiredText(20000, "Terms"), privacyText: requiredText(20000, "Privacy notice") }), fd, async (d, user) => {
    await saveSetting("legal", legalSchema.parse(d));
    await audit(user.id, "update", "Setting", "legal");
    refreshSite();
    return "Terms and privacy notice saved.";
  });
}

// ─── Testimonials ─────────────────────────────────────────────────────

const testimonialSchema = z.object({
  id: optionalText(60),
  name: requiredText(80, "Name"),
  location: optionalText(80),
  content: requiredText(1000, "Testimonial"),
  rating: optionalNumber(1, 5),
  isPublished: checkbox,
  sortOrder: requiredNumber(0, 1000, "Sort order"),
  confirmGenuine: checkbox,
});

export async function saveTestimonialAction(_: ActionState, fd: FormData) {
  return adminAction("content:manage", testimonialSchema, fd, async (d, user) => {
    if (!d.id && !d.confirmGenuine) {
      throw new ActionError("Please confirm this is a genuine customer review shared with permission.", { confirmGenuine: "Required" });
    }
    const data = { name: d.name, location: d.location ?? null, content: d.content, rating: d.rating ? Math.round(d.rating) : null, isPublished: d.isPublished, sortOrder: d.sortOrder };
    const t = d.id ? await prisma.testimonial.update({ where: { id: d.id }, data }) : await prisma.testimonial.create({ data });
    await audit(user.id, d.id ? "update" : "create", "Testimonial", t.id);
    revalidatePath("/admin/testimonials");
    refreshSite();
    return "Testimonial saved.";
  });
}

export async function deleteTestimonialAction(_: ActionState, fd: FormData) {
  return adminAction("content:manage", z.object({ id: z.string().min(1) }), fd, async (d, user) => {
    await prisma.testimonial.delete({ where: { id: d.id } });
    await audit(user.id, "delete", "Testimonial", d.id);
    revalidatePath("/admin/testimonials");
    refreshSite();
    return "Testimonial deleted.";
  });
}

// ─── FAQs ─────────────────────────────────────────────────────────────

const faqSchema = z.object({
  id: optionalText(60),
  question: requiredText(300, "Question"),
  answer: requiredText(3000, "Answer"),
  isPublished: checkbox,
  sortOrder: requiredNumber(0, 1000, "Sort order"),
});

export async function saveFaqAction(_: ActionState, fd: FormData) {
  return adminAction("content:manage", faqSchema, fd, async (d, user) => {
    const data = { question: d.question, answer: d.answer, isPublished: d.isPublished, sortOrder: d.sortOrder };
    const f = d.id ? await prisma.faq.update({ where: { id: d.id }, data }) : await prisma.faq.create({ data });
    await audit(user.id, d.id ? "update" : "create", "Faq", f.id);
    revalidatePath("/admin/faqs");
    refreshSite();
    return "FAQ saved.";
  });
}

export async function deleteFaqAction(_: ActionState, fd: FormData) {
  return adminAction("content:manage", z.object({ id: z.string().min(1) }), fd, async (d, user) => {
    await prisma.faq.delete({ where: { id: d.id } });
    await audit(user.id, "delete", "Faq", d.id);
    revalidatePath("/admin/faqs");
    refreshSite();
    return "FAQ deleted.";
  });
}

// ─── Inquiries ────────────────────────────────────────────────────────

export async function setInquiryStatusAction(_: ActionState, fd: FormData) {
  return adminAction("inquiries:manage", z.object({ id: z.string().min(1), status: z.enum(["NEW", "READ", "RESOLVED"]) }), fd, async (d, user) => {
    await prisma.inquiry.update({ where: { id: d.id }, data: { status: d.status } });
    await audit(user.id, "status", "Inquiry", d.id, { status: d.status });
    revalidatePath("/admin/inquiries");
    return "Inquiry updated.";
  });
}

export async function deleteInquiryAction(_: ActionState, fd: FormData) {
  return adminAction("content:manage", z.object({ id: z.string().min(1) }), fd, async (d, user) => {
    await prisma.inquiry.delete({ where: { id: d.id } });
    await audit(user.id, "delete", "Inquiry", d.id);
    revalidatePath("/admin/inquiries");
    return "Inquiry deleted.";
  });
}
