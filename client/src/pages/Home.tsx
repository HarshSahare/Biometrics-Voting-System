import React, { useEffect } from "react";
import { Link } from "react-router-dom";
import {
  Mail,
  Fingerprint,
  MessageSquare,
  UserCheck,
  Upload,
  Vote,
  Eye,
} from "lucide-react";

import "../HomepageModern.css";

const Home: React.FC = () => {
  // Expand main content to full width while on home
  useEffect(() => {
    const main = document.querySelector(".main-content");
    if (main) main.classList.add("home-full");
    return () => {
      if (main) main.classList.remove("home-full");
    };
  }, []);

  return (
    <div className="flex flex-col bg-white text-gray-800 font-sans">
      {/* Hero Section */}
      <section
        className="relative flex items-center justify-center min-h-[80vh] bg-cover bg-center"
        style={{
          backgroundImage: `url(${process.env.PUBLIC_URL}/retina-hero.jpg)`,
        }}
      >
        <div className="absolute inset-0 bg-gradient-to-r from-black/60 to-transparent"></div>
        <div className="relative z-10 max-w-6xl mx-auto px-8 grid md:grid-cols-2 gap-10 items-center">
          <div className="text-white space-y-6">
            <h1 className="text-4xl md:text-6xl font-extrabold leading-tight">
              The Future of Voting <br />
              Starts with Your <br />
              <span className="text-blue-300">Retina.</span>
            </h1>
            <p className="text-lg opacity-90">
              Experience a new era of transparent and tamper-proof elections
              through retina-based identity verification.
            </p>
            <Link
              to="/register"
              className="inline-block bg-white text-black font-semibold px-6 py-3 rounded-md shadow hover:bg-gray-100 transition"
            >
              Get Started
            </Link>
          </div>
        </div>
      </section>

      {/* Advanced Security Features */}
      <section className="py-16 bg-gray-50 text-center">
        <h2 className="text-2xl md:text-3xl font-bold mb-2">
          Advanced Security Features
        </h2>
        <p className="text-sm text-gray-600 mb-10">
          Enterprise-grade protection for your democratic participation
        </p>

        <div className="max-w-6xl mx-auto grid md:grid-cols-3 gap-8 px-6">
          {/* Email Verification */}
          <div className="bg-white shadow-lg rounded-xl p-6 border border-gray-200 hover:shadow-xl transition">
            <div className="bg-black text-white w-12 h-12 flex items-center justify-center rounded-md mb-4 mx-auto">
              <Mail size={24} />
            </div>
            <h3 className="font-bold text-lg mb-2">Email Verification</h3>
            <p className="text-sm text-gray-600">
              Secure login with verified email confirmations and OTPs.
            </p>
          </div>

          {/* Biometric Verification */}
          <div className="bg-white shadow-lg rounded-xl p-6 border border-gray-200 hover:shadow-xl transition">
            <div className="bg-black text-white w-12 h-12 flex items-center justify-center rounded-md mb-4 mx-auto">
              <Fingerprint size={24} />
            </div>
            <h3 className="font-bold text-lg mb-2">Biometric Verification</h3>
            <p className="text-sm text-gray-600">
              Face and retina scan for identity match checks and fraud
              prevention.
            </p>
          </div>

          {/* SMS Authentication */}
          <div className="bg-white shadow-lg rounded-xl p-6 border border-gray-200 hover:shadow-xl transition">
            <div className="bg-black text-white w-12 h-12 flex items-center justify-center rounded-md mb-4 mx-auto">
              <MessageSquare size={24} />
            </div>
            <h3 className="font-bold text-lg mb-2">SMS Authentication</h3>
            <p className="text-sm text-gray-600">
              SMS link or OTP verification for securely verifying device
              ownership.
            </p>
          </div>
        </div>
      </section>

      {/* How to Vote Section */}
      <section className="py-20" id="how-to-vote">
        <h2 className="text-center text-2xl md:text-3xl font-bold">
          Biometric-Enabled Online Voting Procedure
        </h2>
        <p className="text-center italic text-gray-600 mt-2 mb-14">
          How to Vote?
        </p>

        <div className="max-w-6xl mx-auto flex flex-col gap-[200px] px-6">
          {/* Step 1 */}
          <div className="flex flex-col md:flex-row justify-between gap-10 h-[50vh]s">
            <div className="flex flex-col items-center md:items-start">
              <div className="text-blue-600 font-bold text-lg mb-2">1</div>
              <h3 className="text-lg font-semibold">Create Your Account</h3>
              <p className="text-sm text-gray-600 max-w-sm mt-auto">
                Register with your email, name, and verification details to
                begin secure voter enrollment.
              </p>
            </div>
            <img
              src={`${process.env.PUBLIC_URL}/vote-step1.png`}
              alt="Create Account"
              className="w-100 rounded-lg shadow-md"
            />
          </div>

          {/* Step 2 */}
          <div className="flex flex-col md:flex-row-reverse  justify-between gap-10 h-[50vh]">
            <div className="flex flex-col items-center md:items-start">
              <div className="text-blue-600 font-bold text-lg mb-2">2</div>
              <h3 className="text-lg font-semibold">Verify Your Identity</h3>
              <p className="text-sm text-gray-600 mt-auto max-w-sm">
                Complete KYC verification to activate your identity for online
                access.
              </p>
            </div>
            <img
              src={`${process.env.PUBLIC_URL}/vote-step2.png`}
              alt="Verify Identity"
              className="w-100 rounded-lg shadow-md"
            />
          </div>

          {/* Step 3 */}
          <div className="flex flex-col md:flex-row  justify-between gap-10 h-[50vh]">
            <div className="flex flex-col items-center md:items-start">
              <div className="text-blue-600 font-bold text-lg mb-2">3</div>
              <h3 className="text-lg font-semibold">Upload Your Biometric</h3>
              <p className="text-sm text-gray-600 mt-auto max-w-sm">
                Scan your retina image or fingerprint for verification.
              </p>
            </div>
            <img
              src={`${process.env.PUBLIC_URL}/vote-step3.png`}
              alt="Upload Biometric"
              className="w-100 rounded-lg shadow-md"
            />
          </div>

          {/* Step 4 */}
          <div className="flex flex-col md:flex-row-reverse  justify-between gap-10 h-[50vh]">
            <div className="flex flex-col items-center md:items-start">
              <div className="text-blue-600 font-bold text-lg mb-2">4</div>
              <h3 className="text-lg font-semibold">Cast Your Vote</h3>
              <p className="text-sm text-gray-600 mt-auto max-w-sm">
                After all verification steps, you can cast your secure digital
                vote.
              </p>
            </div>
            <img
              src={`${process.env.PUBLIC_URL}/vote-step4.png`}
              alt="Cast Vote"
              className="w-100 rounded-lg shadow-md"
            />
          </div>

          {/* Step 5 */}
          <div className="flex flex-col md:flex-row justify-between gap-10 h-[50vh]">
            <div className="flex flex-col items-center md:items-start">
              <div className="text-blue-600 font-bold text-lg mb-2">5</div>
              <h3 className="text-lg font-semibold">View Result</h3>
              <p className="text-sm text-gray-600 mt-auto max-w-sm">
                See transparent results with full audit trail and verification.
              </p>
            </div>
            <img
              src={`${process.env.PUBLIC_URL}/vote-step5.png`}
              alt="View Result"
              className="w-100 rounded-lg shadow-md"
            />
          </div>
        </div>
      </section>

      {/* Testimonial Section */}
      <section className="bg-gray-100  text-center">
        <img
          src={`${process.env.PUBLIC_URL}/testimonial.png`}
          alt="testimonial"
          className="w-screen"
        />
      </section>

      {/* Footer Section */}
      <footer className="bg-[#080808] text-white py-12 -mt-5 text-center">
        <h3 className="text-xl font-semibold mb-2">
          Revolutionize Voting with Technology That Ensures Trust
        </h3>
        <p className="text-sm text-gray-400 mb-6">
          Advanced retina-scan electronic voting system for transparent and
          tamper-proof elections.
        </p>
        <div className="flex justify-center gap-4">
          <a href="#" className="hover:text-gray-300">
          <Mail className="w-5 h-5" />
          </a>
          <a href="#" className="hover:text-gray-300">
            <Eye className="w-5 h-5" />
          </a>
        </div>
        <p className="text-xs text-gray-500 mt-6">
          © 2025 Advanced Voting. All rights reserved.
        </p>
      </footer>
    </div>
  );
};

export default Home;
