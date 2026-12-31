import { Navigate, Route, Routes } from 'react-router-dom'
import SiteHeader from './components/SiteHeader.tsx'
import { getCurrentUser } from './data/currentUser.ts'
import VendorRequests from './pages/VendorRequests.tsx'

const user = getCurrentUser()

export default function App() {
  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      <SiteHeader user={user} />
      <Routes>
        <Route path="/" element={<VendorRequests user={user} />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <footer className="site-footer">
        <div className="container">© {new Date().getFullYear()} AIDemo Vendor Portal · Need help? Contact your buyer.</div>
      </footer>
    </>
  )
}
