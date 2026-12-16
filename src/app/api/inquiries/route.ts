import { NextResponse, after } from "next/server";
import { guardJson, jsonError, serverError } from "@/lib/api";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { sendAdminAlert } from "@/lib/notifications";
import { LIMITS } from "@/lib/rate-limit";
import { inquirySchema } from "@/lib/validation/booking";

export async function POST(req: Request) {
  const guard = await guardJson(req, { bucket: "inquiry", ...LIMITS.inquiry, schema: inquirySchema });
  if (!guard.ok) return guard.response;
  const d = guard.data;
  if (d.website) return jsonError(400, "Invalid submission.");
  try {
    const inquiry = await prisma.inquiry.create({
      data: { name: d.name, mobile: d.mobile ?? null, email: d.email ?? null, subject: d.subject ?? null, message: d.message },
    });
    after(() =>
      sendAdminAlert(
        `New inquiry from ${d.name}`,
        `${d.name}\nMobile: ${d.mobile ?? "—"}\nEmail: ${d.email ?? "—"}\nSubject: ${d.subject ?? "—"}\n\n${d.message}\n\nOpen: ${env.siteUrl}/admin/inquiries`,
      ),
    );
    return NextResponse.json({ ok: true, id: inquiry.id }, { status: 201 });
  } catch (err) {
    return serverError(err, "Inquiry creation failed");
  }
}
