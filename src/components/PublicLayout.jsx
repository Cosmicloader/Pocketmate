import { Outlet } from 'react-router-dom'
import PublicHeader from './PublicHeader.jsx'
import BottomNav from './BottomNav.jsx'
import PublicFooter from './PublicFooter.jsx'

/** Shared frame of Home, About and Contact: header, mobile dock, page, footer. */
export default function PublicLayout() {
  return (
    <>
      <PublicHeader />
      <BottomNav />
      <Outlet />
      <PublicFooter />
    </>
  )
}
