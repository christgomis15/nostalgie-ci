import type { Metadata } from 'next'
import HomePage from '@/components/HomePage'
import { NoelForce } from '@/components/NoelDeco'

// Aperçu de l'habillage de Noël (page cachée, non référencée)
export const metadata: Metadata = {
  title: 'Aperçu Noël',
  robots: { index: false, follow: false },
}

export default function ApercuNoel() {
  return (
    <>
      <NoelForce />
      <HomePage />
    </>
  )
}
