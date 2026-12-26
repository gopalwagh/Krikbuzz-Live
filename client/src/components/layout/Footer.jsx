
import './Footer.css';

export default function Footer() {
  return (
    <footer className="footer">
      <div className="container footer-inner">
        <div className="footer-brand-wrap">
          <span className="footer-brand">
            <span className="footer-brand-icon">🏏</span>
            Krikbuzz <span className="footer-brand-highlight">Live</span>
          </span>
          <span className="footer-copyright">
            © {new Date().getFullYear()} Krikbuzz Live. All rights reserved.
          </span>
        </div>

        <div className="footer-description">
          <span className="footer-live-dot" />
          Real-time cricket match centre with AI commentary & insights
        </div>
      </div>
    </footer>
  );
}
