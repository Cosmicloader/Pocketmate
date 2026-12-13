import { EMAIL, EMAIL_URL } from '../lib/contact.js'
import { Link } from 'react-router-dom'

export default function PublicFooter() {
  return (
    <footer>
      <div className="footer-container">
        <div className="footer-about">
          <h2>PocketMate</h2>
          <p>Helping students manage expenses, budgets and shared spending with ease.</p>
        </div>
        <div className="footer-links">
          <h3>Quick Links</h3>
          <ul>
            <li><Link to="/home">Home</Link></li>
            <li><Link to="/about">About Us</Link></li>
            <li><Link to="/contact">Contact Us</Link></li>
            <li><Link to="/signin">Sign In</Link></li>
            <li><Link to="/signup">Sign Up</Link></li>
          </ul>
        </div>
        <div className="footer-contact">
          <h3>Contact Us</h3>
          <p>Email : <a href={EMAIL_URL} target="_blank" rel="noopener noreferrer">{EMAIL}</a></p>
          <p>Phone : +91 98149 XXXXX</p>
          <p>Location : Punjab, India</p>
        </div>
      </div>
      <hr />
      <p className="copyright">© 2026 PocketMate. All Rights Reserved.</p>
    </footer>
  )
}
