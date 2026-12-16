/**
 * End-to-end business workflow against a real PostgreSQL database:
 * online booking → tracking → admin status updates → charges → payments.
 *
 * Requires TEST_DATABASE_URL pointing at a disposable, migrated database:
 *   TEST_DATABASE_URL=postgresql://...doublek_test npm run test:integration
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

const enabled = Boolean(process.env.TEST_DATABASE_URL);

describe.skipIf(!enabled)("booking workflow (database)", async () => {
  const { prisma } = await import("@/lib/db");
  const { BookingError, createBooking, createWalkInOrder, findOrderForTracking, updateOrderCharges, updateOrderStatus } = await import("@/lib/orders");
  const { recordPayment, PaymentError } = await import("@/lib/payments");
  const { saveSetting, getSetting } = await import("@/lib/settings");
  const { getDashboardStats, getScheduleForDate } = await import("@/lib/dashboard");
  const { addDays, manilaDateString } = await import("@/lib/time");
  const { confirmationToken, verifyConfirmationToken } = await import("@/lib/tokens");

  let serviceKg: { id: string };
  let serviceItem: { id: string };
  let area: { id: string };
  let slot: { id: string };
  let userId: string;
  const date = addDays(manilaDateString(), 2);

  async function reset() {
    await prisma.$transaction([
      prisma.notificationLog.deleteMany(),
      prisma.payment.deleteMany(),
      prisma.orderStatusHistory.deleteMany(),
      prisma.orderItem.deleteMany(),
      prisma.order.deleteMany(),
      prisma.customerAddress.deleteMany(),
      prisma.customer.deleteMany(),
      prisma.promotion.deleteMany(),
      prisma.timeSlot.deleteMany(),
      prisma.serviceArea.deleteMany(),
      prisma.service.deleteMany(),
      prisma.setting.deleteMany(),
      prisma.session.deleteMany(),
      prisma.auditLog.deleteMany(),
      prisma.user.deleteMany(),
    ]);
  }

  beforeAll(async () => {
    await reset();
    const user = await prisma.user.create({ data: { email: "staff@test.local", name: "Staff", passwordHash: "x", role: "STAFF" } });
    userId = user.id;
  });

  beforeEach(async () => {
    await prisma.$transaction([
      prisma.payment.deleteMany(),
      prisma.orderStatusHistory.deleteMany(),
      prisma.orderItem.deleteMany(),
      prisma.order.deleteMany(),
      prisma.customerAddress.deleteMany(),
      prisma.customer.deleteMany(),
      prisma.promotion.deleteMany(),
      prisma.timeSlot.deleteMany(),
      prisma.serviceArea.deleteMany(),
      prisma.service.deleteMany(),
      prisma.setting.deleteMany(),
    ]);
    serviceKg = await prisma.service.create({
      data: { slug: "wdf", name: "Washing, Dry and Fold", shortDescription: "s", description: "d", pricingType: "PER_KG", price: 35, minimumKg: 5 },
    });
    serviceItem = await prisma.service.create({
      data: { slug: "iron", name: "Ironing", shortDescription: "s", description: "d", pricingType: "PER_ITEM", price: 15 },
    });
    area = await prisma.serviceArea.create({ data: { name: "Centro (Poblacion)", isActive: true, pickupFee: 20, deliveryFee: 30 } });
    slot = await prisma.timeSlot.create({ data: { label: "", startTime: "09:00", endTime: "11:00", capacity: 1 } });
  });

  afterAll(async () => {
    await reset();
    await prisma.$disconnect();
  });

  const input = (over: Record<string, unknown> = {}) => ({
    customerName: "Maria Santos",
    mobile: "09171234567",
    email: undefined,
    deliveryOption: "PICKUP_AND_DELIVERY" as const,
    addressLine: "12 Mabini St.",
    serviceAreaId: area.id,
    landmark: "near the plaza",
    serviceIds: [serviceKg.id],
    estimatedWeightKg: 4,
    preferredDate: date,
    preferredTime: slot.id,
    specialInstructions: undefined,
    paymentMethod: "GCASH" as const,
    promoCode: undefined,
    acceptTerms: true as const,
    ...over,
  });

  it("creates a booking with a reference, estimate, customer profile and history", async () => {
    const { order, estimateComplete } = await createBooking(input());
    expect(order.reference).toMatch(/^DK-\d{6}-[2-9A-HJKMNP-Z]{4}$/);
    expect(order.status).toBe("PENDING_CONFIRMATION");
    // 4 kg below 5 kg minimum → 5 × 35 = 175, + 20 pickup + 30 delivery
    expect(Number(order.subtotal)).toBe(175);
    expect(Number(order.total)).toBe(225);
    expect(estimateComplete).toBe(true);
    expect(order.preferredPickupSlot).toBe("9:00 AM – 11:00 AM");

    const customer = await prisma.customer.findUniqueOrThrow({ where: { mobile: "09171234567" }, include: { addresses: true } });
    expect(customer.addresses).toHaveLength(1);
    expect(customer.addresses[0].isDefault).toBe(true);
    const history = await prisma.orderStatusHistory.findMany({ where: { orderId: order.id } });
    expect(history.map((h) => h.status)).toEqual(["PENDING_CONFIRMATION"]);

    // Confirmation link token is bound to the reference.
    const token = confirmationToken(order.reference);
    expect(verifyConfirmationToken(order.reference, token)).toBe(true);
    expect(verifyConfirmationToken("DK-000000-AAAA", token)).toBe(false);
  });

  it("estimates per-load services (₱210 per 7 kg load)", async () => {
    const perLoad = await prisma.service.create({
      data: { slug: "wdf-load", name: "Wash, Dry & Fold (load)", shortDescription: "s", description: "d", pricingType: "PER_LOAD", price: 210, kgPerLoad: 7 },
    });
    const { order } = await createBooking(input({ serviceIds: [perLoad.id], estimatedWeightKg: 10, deliveryOption: "NONE", addressLine: undefined, serviceAreaId: undefined }));
    expect(Number(order.subtotal)).toBe(420); // 10 kg → 2 loads
    expect(Number(order.items[0].kgPerLoad)).toBe(7);
    expect(Number(order.items[0].quantity)).toBe(10);

    const charged = await updateOrderCharges(order.id, {
      items: [{ serviceId: perLoad.id, serviceName: perLoad.name, pricingType: "PER_LOAD", unitPrice: 210, quantity: 6.8, minimumKg: null, kgPerLoad: 7 }],
      actualWeightKg: 6.8,
      pickupFee: 0,
      deliveryFee: 0,
      promotionId: null,
      manualDiscount: 0,
      adjustmentAmount: 0,
      pricesFinal: true,
    });
    expect(Number(charged.total)).toBe(210); // actual 6.8 kg → 1 load
  });

  it("reuses the customer for repeat bookings", async () => {
    await createBooking(input());
    await prisma.timeSlot.update({ where: { id: slot.id }, data: { capacity: null } });
    await createBooking(input({ email: "maria@example.com" }));
    const customers = await prisma.customer.findMany();
    expect(customers).toHaveLength(1);
    expect(customers[0].email).toBe("maria@example.com");
  });

  it("enforces coverage, dates, slot capacity and closed days", async () => {
    const inactive = await prisma.serviceArea.create({ data: { name: "Casagan", isActive: false } });
    await expect(createBooking(input({ serviceAreaId: inactive.id }))).rejects.toMatchObject({ fieldErrors: { serviceAreaId: expect.any(String) } });
    await expect(createBooking(input({ preferredDate: addDays(manilaDateString(), -1) }))).rejects.toBeInstanceOf(BookingError);
    await expect(createBooking(input({ preferredDate: addDays(manilaDateString(), 200) }))).rejects.toBeInstanceOf(BookingError);

    await createBooking(input());
    await expect(createBooking(input({ mobile: "09181234567" }))).rejects.toMatchObject({ fieldErrors: { preferredTime: expect.stringContaining("fully booked") } });

    const hours = await getSetting("hours");
    await saveSetting("hours", { ...hours, configured: true, days: [] });
    await prisma.timeSlot.update({ where: { id: slot.id }, data: { capacity: null } });
    await expect(createBooking(input({ mobile: "09191234567" }))).rejects.toMatchObject({ fieldErrors: { preferredDate: expect.stringContaining("closed") } });
  });

  it("allows drop-off bookings without an address", async () => {
    const { order } = await createBooking(input({ deliveryOption: "NONE", addressLine: undefined, serviceAreaId: undefined }));
    expect(order.pickupRequired).toBe(false);
    expect(order.deliveryRequired).toBe(false);
    expect(Number(order.total)).toBe(175);
  });

  it("applies promo codes and rejects invalid ones", async () => {
    await prisma.promotion.create({ data: { title: "Opening", code: "OPEN10", discountType: "PERCENT", value: 10 } });
    const { order } = await createBooking(input({ promoCode: "open10" }));
    expect(Number(order.promoDiscount)).toBe(17.5);
    await prisma.timeSlot.update({ where: { id: slot.id }, data: { capacity: null } });
    await expect(createBooking(input({ promoCode: "NOPE" }))).rejects.toMatchObject({ fieldErrors: { promoCode: expect.any(String) } });
  });

  it("tracks only with the matching mobile number", async () => {
    const { order } = await createBooking(input());
    expect(await findOrderForTracking(order.reference, "09171234567")).not.toBeNull();
    expect(await findOrderForTracking(order.reference, "09990000000")).toBeNull();
    expect(await findOrderForTracking("DK-000000-ZZZZ", "09171234567")).toBeNull();
  });

  it("runs the admin lifecycle: status, charges, payments, completion", async () => {
    const { order } = await createBooking(input());

    const confirmed = await updateOrderStatus(order.id, "CONFIRMED", userId);
    expect(confirmed.order.confirmedAt).not.toBeNull();
    const scheduled = await updateOrderStatus(order.id, "SCHEDULED_FOR_PICKUP", userId);
    expect(scheduled.notification).toBe("PICKUP_CONFIRMATION");
    const picked = await updateOrderStatus(order.id, "PICKED_UP", userId);
    expect(picked.order.pickupCompletedAt).not.toBeNull();

    // Record actual weight and add ironing.
    const charged = await updateOrderCharges(order.id, {
      items: [
        { serviceId: serviceKg.id, serviceName: "Washing, Dry and Fold", pricingType: "PER_KG", unitPrice: 35, quantity: 7.2, minimumKg: 5 },
        { serviceId: serviceItem.id, serviceName: "Ironing", pricingType: "PER_ITEM", unitPrice: 15, quantity: 4, minimumKg: null },
      ],
      actualWeightKg: 7.2,
      pickupFee: 20,
      deliveryFee: 30,
      promotionId: null,
      manualDiscount: 10,
      discountNote: "Suki",
      adjustmentAmount: 0,
      pricesFinal: true,
    });
    // 7.2 × 35 = 252 + 4 × 15 = 60 → 312 + 50 fees − 10 = 352
    expect(Number(charged.total)).toBe(352);
    expect(charged.paymentStatus).toBe("UNPAID");

    await recordPayment(order.id, { type: "PAYMENT", method: "GCASH", amount: 200, referenceNo: "123" }, userId);
    let o = await prisma.order.findUniqueOrThrow({ where: { id: order.id } });
    expect(o.paymentStatus).toBe("PARTIALLY_PAID");
    expect(Number(o.amountPaid)).toBe(200);

    await recordPayment(order.id, { type: "PAYMENT", method: "CASH", amount: 152 }, userId);
    o = await prisma.order.findUniqueOrThrow({ where: { id: order.id } });
    expect(o.paymentStatus).toBe("PAID");

    await expect(recordPayment(order.id, { type: "REFUND", method: "CASH", amount: 1000 }, userId)).rejects.toBeInstanceOf(PaymentError);

    const done = await updateOrderStatus(order.id, "COMPLETED", userId);
    expect(done.notification).toBe("ORDER_COMPLETED");
    expect(done.order.completedAt).not.toBeNull();
    expect(done.order.deliveryCompletedAt).not.toBeNull();

    const stats = await getDashboardStats();
    expect(stats.dailyRevenue).toBe(352);
    expect(stats.completedToday).toBe(1);

    await recordPayment(order.id, { type: "REFUND", method: "CASH", amount: 352 }, userId);
    o = await prisma.order.findUniqueOrThrow({ where: { id: order.id } });
    expect(o.paymentStatus).toBe("REFUNDED");
  });

  it("requires a reason-friendly cancel and keeps history", async () => {
    const { order } = await createBooking(input());
    const r = await updateOrderStatus(order.id, "CANCELLED", userId, "Customer request");
    expect(r.order.cancelReason).toBe("Customer request");
    expect(r.order.cancelledAt).not.toBeNull();
    const h = await prisma.orderStatusHistory.findMany({ where: { orderId: order.id }, orderBy: { createdAt: "asc" } });
    expect(h.map((x) => x.status)).toEqual(["PENDING_CONFIRMATION", "CANCELLED"]);
  });

  it("creates walk-in orders with final prices", async () => {
    const order = await createWalkInOrder(
      { customerName: "Pedro", mobile: "09201234567", pickupRequired: false, deliveryRequired: false, items: [{ serviceId: serviceKg.id, quantity: 6 }], status: "CONFIRMED" },
      userId,
    );
    expect(order.source).toBe("WALK_IN");
    expect(Number(order.total)).toBe(210);
    expect(order.pricesFinal).toBe(true);
  });

  it("lists pickups on the daily schedule", async () => {
    const { order } = await createBooking(input());
    const { pickups } = await getScheduleForDate(date);
    expect(pickups.map((p) => p.id)).toContain(order.id);
  });
});
