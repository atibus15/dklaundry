"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { ActionError, adminAction, type ActionState } from "@/lib/actions";
import { audit } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { checkbox, optionalEmail, optionalText, phMobile, requiredText } from "@/lib/validation/common";

const customerSchema = z.object({
  id: optionalText(60),
  name: requiredText(120, "Name"),
  mobile: phMobile,
  email: optionalEmail,
  notes: optionalText(3000),
});

export async function saveCustomerAction(_: ActionState, fd: FormData) {
  let newId: string | null = null;
  const res = await adminAction("customers:manage", customerSchema, fd, async (d, user) => {
    try {
      if (d.id) {
        await prisma.customer.update({ where: { id: d.id }, data: { name: d.name, mobile: d.mobile, email: d.email ?? null, notes: d.notes ?? null } });
        await audit(user.id, "update", "Customer", d.id);
        revalidatePath(`/admin/customers/${d.id}`);
      } else {
        const c = await prisma.customer.create({ data: { name: d.name, mobile: d.mobile, email: d.email ?? null, notes: d.notes ?? null } });
        await audit(user.id, "create", "Customer", c.id);
        newId = c.id;
      }
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
        throw new ActionError("Another customer already uses this mobile number.", { mobile: "Already in use" });
      }
      throw err;
    }
    revalidatePath("/admin/customers");
    return "Customer saved.";
  });
  if (newId) redirect(`/admin/customers/${newId}`);
  return res;
}

const addressSchema = z.object({
  customerId: z.string().min(1),
  id: optionalText(60),
  label: optionalText(60),
  addressLine: requiredText(300, "Address"),
  serviceAreaId: requiredText(60, "Barangay"),
  landmark: optionalText(200),
  isDefault: checkbox,
});

export async function saveAddressAction(_: ActionState, fd: FormData) {
  return adminAction("customers:manage", addressSchema, fd, async (d, user) => {
    const area = await prisma.serviceArea.findUnique({ where: { id: d.serviceAreaId } });
    if (!area) throw new ActionError("Choose a barangay.", { serviceAreaId: "Required" });
    await prisma.$transaction(async (tx) => {
      if (d.isDefault) await tx.customerAddress.updateMany({ where: { customerId: d.customerId }, data: { isDefault: false } });
      const data = { label: d.label ?? null, addressLine: d.addressLine, barangay: area.name, serviceAreaId: area.id, landmark: d.landmark ?? null, isDefault: d.isDefault };
      if (d.id) await tx.customerAddress.update({ where: { id: d.id, customerId: d.customerId }, data });
      else await tx.customerAddress.create({ data: { ...data, customerId: d.customerId } });
    });
    await audit(user.id, d.id ? "update-address" : "add-address", "Customer", d.customerId);
    revalidatePath(`/admin/customers/${d.customerId}`);
    return "Address saved.";
  });
}

const deleteAddressSchema = z.object({ customerId: z.string().min(1), id: z.string().min(1) });

export async function deleteAddressAction(_: ActionState, fd: FormData) {
  return adminAction("customers:manage", deleteAddressSchema, fd, async (d, user) => {
    await prisma.customerAddress.delete({ where: { id: d.id, customerId: d.customerId } });
    await audit(user.id, "delete-address", "Customer", d.customerId);
    revalidatePath(`/admin/customers/${d.customerId}`);
    return "Address removed.";
  });
}
