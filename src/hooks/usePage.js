import { useEffect } from 'react'

/** Sets the document title and the <body> class for the current page (the CSS targets body.page-*). */
export function usePage(title, bodyClass) {
  useEffect(() => {
    document.title = title
    document.body.className = bodyClass
    return () => {
      document.body.className = ''
    }
  }, [title, bodyClass])
}
