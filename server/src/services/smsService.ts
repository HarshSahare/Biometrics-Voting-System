import twilio from "twilio";
import dotenv from "dotenv";

dotenv.config();

class SMSService {
  private client: twilio.Twilio | null = null;
  private fromNumber: string;
  private mockMode: boolean = false;

  constructor() {
    const accountSid = process.env.TWILIO_ACCOUNT_SID;
    const authToken = process.env.TWILIO_AUTH_TOKEN;
    this.fromNumber = process.env.TWILIO_PHONE_NUMBER || "";

    if (!accountSid || !authToken || !this.fromNumber) {
      console.warn(
        "Twilio credentials not configured. SMS service will be in mock mode."
      );
      this.mockMode = true;
      this.client = null;
    } else {
      try {
        this.client = twilio(accountSid, authToken);
        this.mockMode = false;
      } catch (error) {
        console.error("Failed to initialize Twilio client:", error);
        console.warn("Falling back to SMS mock mode.");
        this.mockMode = true;
        this.client = null;
      }
    }
  }

  // Generate a 6-digit verification code
  private generateVerificationCode(): string {
    return Math.floor(100000 + Math.random() * 900000).toString();
  }

  async sendVerificationCode(to: string, firstName: string): Promise<string> {
    const code = this.generateVerificationCode();
    console.log(`Verification phone code : ${code}`);

    // Remove any formatting from phone number for consistency
    const cleanPhone = to.replace(/[\s()-]/g, "");

    const message = `Hello ${firstName}! Your Secure Voting System verification code is: ${code}. This code expires in 15 minutes. Do not share this code with anyone. #${code}`;

    try {
      // Check if we're in mock mode
      if (this.mockMode || !this.client) {
        // Mock mode for development
        console.log(`[MOCK SMS] Would send to ${cleanPhone}: ${message}`);
        console.log(`[DEV] Verification code for ${cleanPhone}: ${code}`);
        return code;
      }

      await this.client.messages.create({
        body: message,
        from: this.fromNumber,
        to: cleanPhone,
      });

      console.log(`SMS verification code sent to ${cleanPhone}`);
      return code;
    } catch (error) {
      console.error("Failed to send SMS verification code:", error);

      // In development, still return the code for testing
      if (process.env.NODE_ENV === "development") {
        console.log(
          `[DEV FALLBACK] Verification code for ${cleanPhone}: ${code}`
        );
        return code;
      }

      throw new Error("Failed to send SMS verification code");
    }
  }

  async sendWelcomeSMS(to: string, firstName: string): Promise<void> {
    const cleanPhone = to.replace(/[\s()-]/g, "");

    const message = `Welcome ${firstName}! Your phone number has been verified for the Secure Voting System. You're one step closer to secure voting. Next: wait for account approval.`;

    try {
      if (this.mockMode || !this.client) {
        console.log(
          `[MOCK SMS] Would send welcome to ${cleanPhone}: ${message}`
        );
        return;
      }

      await this.client.messages.create({
        body: message,
        from: this.fromNumber,
        to: cleanPhone,
      });

      console.log(`Welcome SMS sent to ${cleanPhone}`);
    } catch (error) {
      console.error("Failed to send welcome SMS:", error);
      // Don't throw error for welcome SMS failure
    }
  }

  async sendVotingNotification(
    to: string,
    firstName: string,
    electionName: string
  ): Promise<void> {
    const cleanPhone = to.replace(/[\s()-]/g, "");

    const message = `Hi ${firstName}! Voting for "${electionName}" is now open. You can cast your secure ballot through the Secure Voting System. Remember: your vote is private and secure.`;

    try {
      if (this.mockMode || !this.client) {
        console.log(
          `[MOCK SMS] Would send voting notification to ${cleanPhone}: ${message}`
        );
        return;
      }

      await this.client.messages.create({
        body: message,
        from: this.fromNumber,
        to: cleanPhone,
      });

      console.log(`Voting notification sent to ${cleanPhone}`);
    } catch (error) {
      console.error("Failed to send voting notification:", error);
      // Don't throw error for notification failure
    }
  }

  async sendVoteConfirmation(to: string, firstName: string): Promise<void> {
    const cleanPhone = to.replace(/[\s()-]/g, "");

    const message = `Thank you ${firstName}! Your vote has been securely recorded in the Secure Voting System. Your participation in democracy matters. Confirmation: Vote submitted successfully.`;

    try {
      if (this.mockMode || !this.client) {
        console.log(
          `[MOCK SMS] Would send vote confirmation to ${cleanPhone}: ${message}`
        );
        return;
      }

      await this.client.messages.create({
        body: message,
        from: this.fromNumber,
        to: cleanPhone,
      });

      console.log(`Vote confirmation sent to ${cleanPhone}`);
    } catch (error) {
      console.error("Failed to send vote confirmation:", error);
      // Don't throw error for confirmation failure
    }
  }

  async sendVoteVerificationOTP(to: string, firstName: string, otp: string): Promise<void> {
    const cleanPhone = to.replace(/[\s()-]/g, "");

    const message = `🗳️ URGENT: ${firstName}, your vote verification code is: ${otp}. This code expires in 10 minutes. Part of multi-factor voting security. DO NOT SHARE. Secure Voting System`;

    try {
      if (this.mockMode || !this.client) {
        console.log(
          `[MOCK SMS] Would send vote verification OTP to ${cleanPhone}: ${message}`
        );
        console.log(`[DEV] Vote verification OTP for ${cleanPhone}: ${otp}`);
        return;
      }

      await this.client.messages.create({
        body: message,
        from: this.fromNumber,
        to: cleanPhone,
      });

      console.log(`Vote verification OTP sent to ${cleanPhone}`);
    } catch (error) {
      console.error("Failed to send vote verification OTP:", error);
      throw new Error("Failed to send vote verification OTP");
    }
  }

  // Future method for biometric verification notification
  async sendBiometricVerificationNotification(
    to: string,
    firstName: string
  ): Promise<void> {
    const cleanPhone = to.replace(/[\s()-]/g, "");

    const message = `Hi ${firstName}! Your account is now ready for biometric verification (retina scan). Please visit an authorized verification center to complete this final security step.`;

    try {
      if (this.mockMode || !this.client) {
        console.log(
          `[MOCK SMS] Would send biometric notification to ${cleanPhone}: ${message}`
        );
        return;
      }

      await this.client.messages.create({
        body: message,
        from: this.fromNumber,
        to: cleanPhone,
      });

      console.log(`Biometric verification notification sent to ${cleanPhone}`);
    } catch (error) {
      console.error("Failed to send biometric notification:", error);
    }
  }
}

export default new SMSService();
