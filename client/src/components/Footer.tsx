import React from "react";
import { Link } from "react-router-dom";

const Footer: React.FC = () => {
  return (
    <footer className="modern-footer " role="contentinfo">
      <div className="footer-container">
        <div className="footer-content">
          <div className="footer-section footer-brand">
            <div className="footer-logo">
              <span className="footer-logo-icon">🏛️</span>
              <span className="footer-logo-text">SecureVote</span>
            </div>
            <p className="footer-description">
              Empowering democracy through secure, transparent, and accessible
              voting technology.
            </p>
            <div className="footer-trust-badges">
              <span className="trust-badge">✅ Government Certified</span>
              <span className="trust-badge">🔒 Bank-Level Security</span>
            </div>
          </div>

          <div className="footer-section footer-links">
            <h4 className="footer-section-title">Quick Links</h4>
            <div className="footer-nav-links">
              <Link to="/" className="footer-link" aria-label="Go to Home">
                <span className="footer-link-icon">🏠</span>
                Home
              </Link>
              <a href="/#how-to-vote" className="footer-link">
                <span className="footer-link-icon">🗳️</span>
                How to Vote
              </a>
              <a href="/#eligibility" className="footer-link">
                <span className="footer-link-icon">🎯</span>
                Eligibility
              </a>
              <a href="/#faqs" className="footer-link">
                <span className="footer-link-icon">❓</span>
                FAQs
              </a>
              <a href="/#contact" className="footer-link">
                <span className="footer-link-icon">📞</span>
                Support
              </a>
            </div>
          </div>

          <div className="footer-section footer-legal">
            <h4 className="footer-section-title">Legal & Privacy</h4>
            <div className="footer-legal-links">
              <a href="/privacy" className="footer-legal-link">
                Privacy Policy
              </a>
              <a href="/terms" className="footer-legal-link">
                Terms of Service
              </a>
              <a href="/accessibility" className="footer-legal-link">
                Accessibility
              </a>
              <a href="/security" className="footer-legal-link">
                Security
              </a>
            </div>
          </div>

          <div className="footer-section footer-contact">
            <h4 className="footer-section-title">24/7 Support</h4>
            <div className="footer-contact-info">
              <div className="footer-contact-item">
                <span className="footer-contact-icon">📧</span>
                <span>support@gov-vote.example</span>
              </div>
              <div className="footer-contact-item">
                <span className="footer-contact-icon">📞</span>
                <span>1-800-GOV-VOTE</span>
              </div>
            </div>
          </div>
        </div>

        <div className="footer-bottom">
          <div className="footer-bottom-content">
            <p className="footer-copyright">
              &copy; 2024 Secure Government Voting System. All rights reserved.
            </p>
            <div className="footer-social">
              <span className="footer-social-text">
                Secured by advanced encryption
              </span>
              <div className="footer-security-icons">
                <span className="security-icon" title="SSL Encrypted">
                  🔒
                </span>
                <span className="security-icon" title="Government Approved">
                  🏛️
                </span>
                <span className="security-icon" title="Audit Verified">
                  ✅
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
