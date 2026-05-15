import nodemailer from "nodemailer";
import dotenv from "dotenv";

dotenv.config();

interface EmailConfig {
  host: string;
  port: number;
  secure: boolean;
  auth: {
    user: string;
    pass: string;
  };
}

class EmailService {
  private transporter: nodemailer.Transporter;

  constructor() {
    const config: EmailConfig = {
      host: process.env.EMAIL_HOST || "smtp.gmail.com",
      port: parseInt(process.env.EMAIL_PORT || "587"),
      secure: process.env.EMAIL_PORT === "465", // true for 465, false for other ports
      auth: {
        user: process.env.EMAIL_USER || "",
        pass: process.env.EMAIL_PASS || "",
      },
    };

    this.transporter = nodemailer.createTransport(config);
  }

  async sendVerificationEmail(
    to: string,
    token: string,
    firstName: string
  ): Promise<void> {
    const verificationUrl = `${
      process.env.FRONTEND_URL || "http://localhost:3000"
    }/verify-email?token=${token}`;

    const mailOptions = {
      from: `"Secure Voting System" <${process.env.EMAIL_USER}>`,
      to: to,
      subject: "Email Verification - Secure Voting System",
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <style>
            body { font-family: Arial, sans-serif; margin: 0; padding: 20px; background-color: #f5f5f5; }
            .container { max-width: 600px; margin: 0 auto; background-color: white; padding: 30px; border-radius: 8px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
            .header { text-align: center; color: #2c5282; margin-bottom: 30px; }
            .content { line-height: 1.6; color: #333; }
            .button { display: inline-block; padding: 12px 24px; background-color: #2c5282; color: white; text-decoration: none; border-radius: 4px; margin: 20px 0; }
            .button:hover { background-color: #2a4a7a; }
            .footer { margin-top: 30px; padding-top: 20px; border-top: 1px solid #eee; font-size: 14px; color: #666; }
            .security-notice { background-color: #fff3cd; padding: 15px; border-radius: 4px; border-left: 4px solid #ffc107; margin: 20px 0; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>🗳️ Secure Voting System</h1>
              <h2>Email Verification Required</h2>
            </div>
            
            <div class="content">
              <p>Hello ${firstName},</p>
              
              <p>Thank you for registering with our Secure Voting System. To complete your registration and ensure the security of your account, please verify your email address.</p>
              
              <div style="text-align: center;">
                <a href="${verificationUrl}" class="button">Verify Email Address</a>
              </div>
              
              <p>Or copy and paste this link into your browser:</p>
              <p style="word-break: break-all; background-color: #f8f9fa; padding: 10px; border-radius: 4px;">${verificationUrl}</p>
              
              <div class="security-notice">
                <strong>🔒 Security Notice:</strong> This verification link will expire in 15 minutes for your security. If you did not create an account, please ignore this email.
              </div>
              
              <p>After verifying your email, you'll need to:</p>
              <ol>
                <li>Verify your phone number</li>
                <li>Wait for account approval by election officials</li>
                <li>Complete any additional verification steps as required</li>
              </ol>
              
              <p>Your security and the integrity of the voting process are our top priorities.</p>
            </div>
            
            <div class="footer">
              <p>Best regards,<br>The Secure Voting System Team</p>
              <p><small>This is an automated message. Please do not reply to this email.</small></p>
            </div>
          </div>
        </body>
        </html>
      `,
    };

    try {
      await this.transporter.sendMail(mailOptions);
      console.log(`Verification email sent to ${to}`);
    } catch (error) {
      console.error("Failed to send verification email:", error);
      throw new Error("Failed to send verification email");
    }
  }

  async sendWelcomeEmail(to: string, firstName: string): Promise<void> {
    const mailOptions = {
      from: `"Secure Voting System" <${process.env.EMAIL_USER}>`,
      to: to,
      subject: "Welcome to Secure Voting System - Email Verified",
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <style>
            body { font-family: Arial, sans-serif; margin: 0; padding: 20px; background-color: #f5f5f5; }
            .container { max-width: 600px; margin: 0 auto; background-color: white; padding: 30px; border-radius: 8px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
            .header { text-align: center; color: #28a745; margin-bottom: 30px; }
            .content { line-height: 1.6; color: #333; }
            .next-steps { background-color: #e8f5e8; padding: 20px; border-radius: 4px; margin: 20px 0; }
            .footer { margin-top: 30px; padding-top: 20px; border-top: 1px solid #eee; font-size: 14px; color: #666; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>🗳️ Secure Voting System</h1>
              <h2>✅ Email Verified Successfully!</h2>
            </div>
            
            <div class="content">
              <p>Congratulations ${firstName}!</p>
              
              <p>Your email has been successfully verified. You're one step closer to participating in secure, transparent elections.</p>
              
              <div class="next-steps">
                <h3>Next Steps:</h3>
                <ol>
                  <li><strong>Verify your phone number</strong> - Complete SMS verification</li>
                  <li><strong>Wait for approval</strong> - Election officials will review your registration</li>
                  <li><strong>Future biometric verification</strong> - Additional security measures may be required</li>
                </ol>
              </div>
              
              <p>You'll receive notifications as your registration progresses through each verification stage.</p>
              
              <p>Thank you for participating in our secure democratic process!</p>
            </div>
            
            <div class="footer">
              <p>Best regards,<br>The Secure Voting System Team</p>
            </div>
          </div>
        </body>
        </html>
      `,
    };

    try {
      await this.transporter.sendMail(mailOptions);
      console.log(`Welcome email sent to ${to}`);
    } catch (error) {
      console.error("Failed to send welcome email:", error);
      // Don't throw error for welcome email failure
    }
  }

  async sendPasswordResetEmail(
    to: string,
    token: string,
    firstName: string
  ): Promise<void> {
    const resetUrl = `${
      process.env.FRONTEND_URL || "http://localhost:3000"
    }/reset-password?token=${token}`;

    const mailOptions = {
      from: `"Secure Voting System" <${process.env.EMAIL_USER}>`,
      to: to,
      subject: "Password Reset - Secure Voting System",
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <style>
            body { font-family: Arial, sans-serif; margin: 0; padding: 20px; background-color: #f5f5f5; }
            .container { max-width: 600px; margin: 0 auto; background-color: white; padding: 30px; border-radius: 8px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
            .header { text-align: center; color: #dc3545; margin-bottom: 30px; }
            .content { line-height: 1.6; color: #333; }
            .button { display: inline-block; padding: 12px 24px; background-color: #dc3545; color: white; text-decoration: none; border-radius: 4px; margin: 20px 0; }
            .security-notice { background-color: #f8d7da; padding: 15px; border-radius: 4px; border-left: 4px solid #dc3545; margin: 20px 0; }
            .footer { margin-top: 30px; padding-top: 20px; border-top: 1px solid #eee; font-size: 14px; color: #666; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>🗳️ Secure Voting System</h1>
              <h2>🔒 Password Reset Request</h2>
            </div>
            
            <div class="content">
              <p>Hello ${firstName},</p>
              
              <p>We received a request to reset your password for your Secure Voting System account.</p>
              
              <div style="text-align: center;">
                <a href="${resetUrl}" class="button">Reset Password</a>
              </div>
              
              <div class="security-notice">
                <strong>⚠️ Security Notice:</strong> This password reset link will expire in 15 minutes. If you did not request a password reset, please ignore this email and consider changing your password if you suspect unauthorized access.
              </div>
              
              <p>For your security, please ensure you're accessing the official voting system website.</p>
            </div>
            
            <div class="footer">
              <p>Best regards,<br>The Secure Voting System Team</p>
              <p><small>This is an automated message. Please do not reply to this email.</small></p>
            </div>
          </div>
        </body>
        </html>
      `,
    };

    try {
      await this.transporter.sendMail(mailOptions);
      console.log(`Password reset email sent to ${to}`);
    } catch (error) {
      console.error("Failed to send password reset email:", error);
      throw new Error("Failed to send password reset email");
    }
  }

  async sendVoteVerificationOTP(
    to: string,
    firstName: string,
    otp: string
  ): Promise<void> {
    const mailOptions = {
      from: `"Secure Voting System" <${process.env.EMAIL_USER}>`,
      to: to,
      subject: "🗳️ Vote Verification Code - URGENT",
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <style>
            body { font-family: Arial, sans-serif; margin: 0; padding: 20px; background-color: #f5f5f5; }
            .container { max-width: 600px; margin: 0 auto; background-color: white; padding: 30px; border-radius: 8px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
            .header { text-align: center; color: #dc3545; margin-bottom: 30px; }
            .content { line-height: 1.6; color: #333; }
            .otp-box { background-color: #fff3cd; border: 3px solid #ffc107; padding: 20px; border-radius: 8px; text-align: center; margin: 20px 0; }
            .otp-code { font-size: 36px; font-weight: bold; color: #dc3545; letter-spacing: 8px; margin: 10px 0; }
            .security-notice { background-color: #d1ecf1; padding: 15px; border-radius: 4px; border-left: 4px solid #0dcaf0; margin: 20px 0; }
            .footer { margin-top: 30px; padding-top: 20px; border-top: 1px solid #eee; font-size: 14px; color: #666; }
            .urgent { background-color: #f8d7da; border-left: 4px solid #dc3545; padding: 15px; margin: 20px 0; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>🗳️ Secure Voting System</h1>
              <h2>🔐 Vote Verification Required</h2>
            </div>
            
            <div class="content">
              <p>Hello ${firstName},</p>
              
              <div class="urgent">
                <strong>🚨 URGENT - Vote Verification in Progress</strong><br>
                You are currently in the process of casting your vote. This is a critical security step.
              </div>
              
              <p>Your 6-digit email verification code is:</p>
              
              <div class="otp-box">
                <p>Your Verification Code:</p>
                <div class="otp-code">${otp}</div>
                <p><small>Valid for 10 minutes only</small></p>
              </div>
              
              <div class="security-notice">
                <strong>🔒 Security Requirements:</strong><br>
                This code is part of our multi-factor authentication for voting. You will also need:
                <ul>
                  <li>✉️ Email verification (this code)</li>
                  <li>📱 SMS verification code</li>
                  <li>👁️ Biometric retina scan verification</li>
                </ul>
                All three verifications must be completed to cast your vote.
              </div>
              
              <p><strong>Important:</strong> This code expires in 10 minutes. If you did not initiate voting, please contact election officials immediately.</p>
              
              <p>Enter this code in your voting interface to continue with the voting process.</p>
            </div>
            
            <div class="footer">
              <p>Best regards,<br>The Secure Voting System Team</p>
              <p><strong>⚠️ DO NOT share this code with anyone. Election officials will never ask for your verification codes.</strong></p>
            </div>
          </div>
        </body>
        </html>
      `,
    };

    try {
      await this.transporter.sendMail(mailOptions);
      console.log(`Vote verification OTP email sent to ${to}`);
    } catch (error) {
      console.error("Failed to send vote verification OTP email:", error);
      throw new Error("Failed to send vote verification OTP email");
    }
  }

  async sendBiometricApprovalEmail(
    to: string,
    firstName: string,
    status: "approved" | "rejected",
    reason?: string,
    comments?: string
  ): Promise<void> {
    const loginUrl = `${
      process.env.FRONTEND_URL || "http://localhost:3000"
    }/login`;
    const isApproved = status === "approved";

    const mailOptions = {
      from: `"Secure Voting System" <${process.env.EMAIL_USER}>`,
      to: to,
      subject: isApproved
        ? "✅ Biometric Verification Approved - Ready for Voting!"
        : "❌ Biometric Verification Rejected - Action Required",
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <style>
            body { font-family: Arial, sans-serif; margin: 0; padding: 20px; background-color: #f5f5f5; }
            .container { max-width: 600px; margin: 0 auto; background-color: white; padding: 30px; border-radius: 8px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
            .header { text-align: center; color: ${
              isApproved ? "#28a745" : "#dc3545"
            }; margin-bottom: 30px; }
            .content { line-height: 1.6; color: #333; }
            .button { display: inline-block; padding: 12px 24px; background-color: ${
              isApproved ? "#28a745" : "#dc3545"
            }; color: white; text-decoration: none; border-radius: 4px; margin: 20px 0; }
            .status-notice { background-color: ${
              isApproved ? "#d4edda" : "#f8d7da"
            }; padding: 20px; border-radius: 4px; border-left: 4px solid ${
        isApproved ? "#28a745" : "#dc3545"
      }; margin: 20px 0; }
            .next-steps { background-color: #e2e3e5; padding: 20px; border-radius: 4px; margin: 20px 0; }
            .footer { margin-top: 30px; padding-top: 20px; border-top: 1px solid #eee; font-size: 14px; color: #666; }
            .rejection-details { background-color: #fff3cd; padding: 15px; border-radius: 4px; border-left: 4px solid #ffc107; margin: 20px 0; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>🗳️ Secure Voting System</h1>
              <h2>${
                isApproved
                  ? "✅ Biometric Verification Approved!"
                  : "❌ Biometric Verification Rejected"
              }</h2>
            </div>
            
            <div class="content">
              <p>Dear ${firstName},</p>
              
              <div class="status-notice">
                <strong>${
                  isApproved
                    ? "✅ BIOMETRIC VERIFICATION APPROVED"
                    : "❌ BIOMETRIC VERIFICATION REJECTED"
                }</strong><br>
                ${
                  isApproved
                    ? "Your biometric image has been reviewed and approved by our administrators. Your biometric verification is now active."
                    : "Your biometric submission has been reviewed and unfortunately cannot be approved at this time."
                }
              </div>
              
              ${
                !isApproved && reason
                  ? `
                <div class="rejection-details">
                  <strong>📝 Reason for Rejection:</strong><br>
                  ${reason}
                  ${
                    comments
                      ? `<br><br><strong>Additional Comments:</strong><br>${comments}`
                      : ""
                  }
                </div>
              `
                  : ""
              }
              
              ${
                isApproved
                  ? `
                <p>Great news! With your biometric verification approved, you can now use biometric authentication during the voting process for enhanced security.</p>
                
                <div style="text-align: center;">
                  <a href="${loginUrl}" class="button">Access Your Account</a>
                </div>
                
                <div class="next-steps">
                  <h3>What happens next:</h3>
                  <ul>
                    <li>✅ Your biometric data is now securely stored</li>
                    <li>🗳️ Wait for final voting eligibility approval from administrators</li>
                    <li>👁️ During voting, you'll use biometric verification for security</li>
                    <li>🔐 Your vote will be protected by multiple security layers</li>
                  </ul>
                </div>
              `
                  : `
                <p>Don't worry - you can resubmit a new biometric image addressing the concerns mentioned above.</p>
                
                <div style="text-align: center;">
                  <a href="${loginUrl}" class="button">Resubmit Biometric Image</a>
                </div>
                
                <div class="next-steps">
                  <h3>How to resubmit:</h3>
                  <ul>
                    <li>📷 Ensure good lighting and image quality</li>
                    <li>👁️ Take a clear photo of your eye/retina</li>
                    <li>📱 Use a high-quality camera or scanner</li>
                    <li>🖼️ Make sure the image is in focus and well-lit</li>
                    <li>📋 Address any specific concerns mentioned in the rejection reason</li>
                  </ul>
                </div>
              `
              }
              
              <p>${
                isApproved
                  ? "Thank you for your patience during the verification process. Your security is our top priority."
                  : "If you have questions about the rejection or need assistance, please contact our support team."
              }</p>
            </div>
            
            <div class="footer">
              <p>Best regards,<br>The Biometric Verification Team</p>
              <p><small>This is an automated notification. For support, please contact administrators.</small></p>
            </div>
          </div>
        </body>
        </html>
      `,
    };

    try {
      await this.transporter.sendMail(mailOptions);
      console.log(`Biometric ${status} email sent to ${to}`);
    } catch (error) {
      console.error(`Failed to send biometric ${status} email:`, error);
      // Don't throw error - approval/rejection can succeed without email
    }
  }

  async sendVotingApprovalEmail(to: string, firstName: string): Promise<void> {
    const loginUrl = `${
      process.env.FRONTEND_URL || "http://localhost:3000"
    }/login`;

    const mailOptions = {
      from: `"Secure Voting System" <${process.env.EMAIL_USER}>`,
      to: to,
      subject: "🎉 Voting Eligibility Approved - You Can Now Vote!",
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <style>
            body { font-family: Arial, sans-serif; margin: 0; padding: 20px; background-color: #f5f5f5; }
            .container { max-width: 600px; margin: 0 auto; background-color: white; padding: 30px; border-radius: 8px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
            .header { text-align: center; color: #28a745; margin-bottom: 30px; }
            .content { line-height: 1.6; color: #333; }
            .button { display: inline-block; padding: 12px 24px; background-color: #28a745; color: white; text-decoration: none; border-radius: 4px; margin: 20px 0; }
            .button:hover { background-color: #218838; }
            .approval-notice { background-color: #d4edda; padding: 20px; border-radius: 4px; border-left: 4px solid #28a745; margin: 20px 0; }
            .voting-steps { background-color: #e2e3e5; padding: 20px; border-radius: 4px; margin: 20px 0; }
            .footer { margin-top: 30px; padding-top: 20px; border-top: 1px solid #eee; font-size: 14px; color: #666; }
            .important { background-color: #fff3cd; padding: 15px; border-radius: 4px; border-left: 4px solid #ffc107; margin: 20px 0; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>🗳️ Secure Voting System</h1>
              <h2>🎉 Congratulations! You're Approved to Vote</h2>
            </div>
            
            <div class="content">
              <p>Dear ${firstName},</p>
              
              <div class="approval-notice">
                <strong>✅ VOTING ELIGIBILITY APPROVED</strong><br>
                Your registration has been reviewed and approved by election officials. You are now eligible to participate in the election!
              </div>
              
              <p>You can now cast your vote for all available positions and candidates in the current election.</p>
              
              <div style="text-align: center;">
                <a href="${loginUrl}" class="button">Access Voting Portal</a>
              </div>
              
              <div class="voting-steps">
                <h3>How to Vote:</h3>
                <ol>
                  <li><strong>Login</strong> to your account using the button above</li>
                  <li><strong>Navigate</strong> to the voting section</li>
                  <li><strong>Complete</strong> the multi-factor verification process:
                    <ul>
                      <li>Email OTP verification</li>
                      <li>SMS OTP verification</li>
                      <li>Biometric retina scan (if enabled)</li>
                    </ul>
                  </li>
                  <li><strong>Review</strong> candidates for each position</li>
                  <li><strong>Cast</strong> your votes</li>
                  <li><strong>Confirm</strong> your selections</li>
                </ol>
              </div>
              
              <div class="important">
                <strong>⚠️ Important Reminders:</strong>
                <ul>
                  <li>You can only vote once per position</li>
                  <li>All votes are encrypted and anonymous</li>
                  <li>Complete all verification steps when voting</li>
                  <li>Your vote cannot be changed once submitted</li>
                  <li>Never share your login credentials or verification codes</li>
                </ul>
              </div>
              
              <p>Thank you for participating in our democratic process. Your voice matters!</p>
            </div>
            
            <div class="footer">
              <p>Best regards,<br>The Election Administration Team</p>
              <p><small>This is an automated notification. For support, please contact election officials.</small></p>
            </div>
          </div>
        </body>
        </html>
      `,
    };

    try {
      await this.transporter.sendMail(mailOptions);
      console.log(`Voting approval email sent to ${to}`);
    } catch (error) {
      console.error("Failed to send voting approval email:", error);
      // Don't throw error - approval can succeed without email
    }
  }
}

export default new EmailService();
