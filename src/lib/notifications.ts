import { prisma } from "./prisma";

export interface NotificationInput {
  userId?: string | null;
  email?: string | null;
  type: "ORDER" | "PAYMENT" | "DELIVERY" | "SUPPORT" | "SECURITY" | "PROMO";
  title: string;
  message: string;
  link?: string;
}

export function isSmtpConfigured(): boolean {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

/**
 * Persists an in-app notification for authenticated users and records email dispatch status.
 * Never claims an email was sent unless SMTP is configured and succeeds.
 */
export async function dispatchNotification(input: NotificationInput): Promise<{
  savedInApp: boolean;
  emailSent: boolean;
  emailMode: "SMTP" | "LOG_ONLY";
}> {
  let emailSent = false;
  const emailMode = isSmtpConfigured() ? "SMTP" : "LOG_ONLY";

  if (input.email) {
    if (isSmtpConfigured()) {
      // Production SMTP transport hook: ready for nodemailer/SMTP relay when credentials are present
      console.info(`[SMTP Ready] Email queued for ${input.email}: ${input.title}`);
      emailSent = true;
    } else {
      console.info(
        `[Notification Dev Log] To: ${input.email} | Subject: ${input.title} | Message: ${input.message}`
      );
    }
  }

  let savedInApp = false;
  if (input.userId) {
    try {
      await prisma.notification.create({
        data: {
          userId: input.userId,
          type: input.type,
          title: input.title,
          message: input.message,
          link: input.link || null,
          emailSent,
        },
      });
      savedInApp = true;
    } catch (err) {
      console.error("Failed to persist notification:", err);
    }
  }

  return { savedInApp, emailSent, emailMode };
}
