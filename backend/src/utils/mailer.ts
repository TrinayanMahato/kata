import "dotenv/config";
import { Resend } from "resend";

const resend = new Resend(process.env.RESEND_API_KEY);
const from =
  process.env.RESEND_FROM_EMAIL || "Event Booking <onboarding@resend.dev>";

export async function sendVerificationCode(
  to: string,
  code: string
): Promise<void> {
  const { error } = await resend.emails.send({
    from,
    to,
    subject: "Your verification code",
    text: `Your verification code is: ${code}. It expires in 10 minutes.`,
  });

  if (error) {
    throw new Error(`Failed to send verification email: ${error.message}`);
  }
}
