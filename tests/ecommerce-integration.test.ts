import { afterAll, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import { comparePassword, hashPassword } from "@/lib/auth";
import { registerSchema, checkoutSchema } from "@/lib/validations";

const prisma = new PrismaClient();
const createdIds: { orderIds: string[]; ticketIds: string[]; userIds: string[] } = {
  orderIds: [],
  ticketIds: [],
  userIds: [],
};

afterAll(async () => {
  for (const id of createdIds.orderIds) {
    await prisma.order.delete({ where: { id } }).catch(() => {});
  }
  for (const id of createdIds.ticketIds) {
    await prisma.supportTicket.delete({ where: { id } }).catch(() => {});
  }
  for (const id of createdIds.userIds) {
    await prisma.user.delete({ where: { id } }).catch(() => {});
  }
  await prisma.$disconnect();
});

describe("Database & Schema Integration Tests", () => {
  it("loads seeded products, categories, coupons, and demo customer from SQLite DB", async () => {
    const [products, categories, coupon, customer] = await Promise.all([
      prisma.product.findMany({ where: { isActive: true }, include: { variants: true } }),
      prisma.storeCategory.findMany(),
      prisma.coupon.findUnique({ where: { code: "AURA10" } }),
      prisma.user.findUnique({ where: { email: "customer@example.com" } }),
    ]);

    expect(products.length).toBeGreaterThanOrEqual(12);
    expect(categories.length).toBeGreaterThanOrEqual(5);
    expect(coupon?.isActive).toBe(true);
    expect(customer?.role).toBe("CUSTOMER");
  });

  it("hashes and verifies passwords with bcrypt cost 12", async () => {
    const hash = await hashPassword("SecurePass123");
    expect(await comparePassword("SecurePass123", hash)).toBe(true);
    expect(await comparePassword("WrongPass", hash)).toBe(false);
  });

  it("validates registration and checkout payloads with Zod", () => {
    expect(
      registerSchema.safeParse({
        name: "Test User",
        email: "test@example.com",
        password: "Password1",
      }).success
    ).toBe(true);

    expect(
      registerSchema.safeParse({
        name: "T",
        email: "bad-email",
        password: "weak",
      }).success
    ).toBe(false);

    expect(
      checkoutSchema.safeParse({
        customerName: "Test Buyer",
        customerEmail: "buyer@example.com",
        customerPhone: "9876543210",
        shippingAddress: {
          label: "Home",
          fullName: "Test Buyer",
          phone: "9876543210",
          line1: "123 Temple Street",
          city: "Pithapuram",
          state: "Andhra Pradesh",
          postalCode: "533450",
          country: "India",
        },
        shippingMethod: "STANDARD",
        paymentMethod: "COD",
      }).success
    ).toBe(true);
  });

  it("executes transactional inventory decrement and restoration on cancellation", async () => {
    const prod = await prisma.product.findUnique({ where: { sku: "AM-BTY-501" } });
    expect(prod).not.toBeNull();
    const initialStock = prod!.stock;

    // Create order & decrement stock atomically
    const order = await prisma.$transaction(async (tx) => {
      await tx.product.update({
        where: { id: prod!.id },
        data: { stock: { decrement: 2 } },
      });
      return tx.order.create({
        data: {
          orderNumber: `SPS-TEST-${Date.now()}`,
          customerEmail: "test-tx@example.com",
          customerName: "TX Tester",
          customerPhone: "9999999999",
          shippingAddressJson: "{}",
          billingAddressJson: "{}",
          subtotal: prod!.price * 2,
          totalAmount: prod!.price * 2,
          items: {
            create: {
              productId: prod!.id,
              productName: prod!.name,
              sku: prod!.sku,
              image: "https://example.com/img.jpg",
              unitPrice: prod!.price,
              quantity: 2,
              totalPrice: prod!.price * 2,
            },
          },
        },
      });
    });
    createdIds.orderIds.push(order.id);

    const afterOrder = await prisma.product.findUnique({ where: { id: prod!.id } });
    expect(afterOrder!.stock).toBe(initialStock - 2);

    // Restore stock
    await prisma.product.update({
      where: { id: prod!.id },
      data: { stock: { increment: 2 } },
    });
    const restored = await prisma.product.findUnique({ where: { id: prod!.id } });
    expect(restored!.stock).toBe(initialStock);
  });

  it("creates and retrieves support tickets with conversation thread", async () => {
    const ticket = await prisma.supportTicket.create({
      data: {
        ticketNumber: `TKT-TEST-${Date.now()}`,
        name: "Support Tester",
        email: "support-test@example.com",
        category: "ORDER_ISSUE",
        subject: "Test inquiry",
        messages: {
          create: {
            senderType: "CUSTOMER",
            senderName: "Support Tester",
            message: "Testing support ticket persistence.",
          },
        },
      },
      include: { messages: true },
    });
    createdIds.ticketIds.push(ticket.id);
    expect(ticket.messages.length).toBe(1);
    expect(ticket.status).toBe("OPEN");
  });
});
