import { env } from "../config/env";
import { ApiError } from "../utils/api-error";

export async function sendRegistrationOtp(phone: string, otp: string) {
  if (env.SMS_PROVIDER !== "twilio") {
    throw new ApiError(503, "SMS verification is not configured. Please contact support.");
  }

  const { TWILIO_ACCOUNT_SID: accountSid, TWILIO_AUTH_TOKEN: authToken, TWILIO_FROM_NUMBER: fromNumber } = env;
  if (!accountSid || !authToken || !fromNumber) {
    throw new ApiError(503, "SMS verification is not configured. Please contact support.");
  }

  const credentials = Buffer.from(`${accountSid}:${authToken}`).toString("base64");
  const message = new URLSearchParams({
    To: phone,
    From: fromNumber,
    Body: `Your Roadside AAA verification code is ${otp}. It expires in 5 minutes.`,
  });

  try {
    const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${credentials}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: message,
    });

    if (!response.ok) {
      throw new ApiError(502, "SMS delivery failed. Please try again later.");
    }
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    throw new ApiError(502, "SMS delivery failed. Please try again later.");
  }
}
