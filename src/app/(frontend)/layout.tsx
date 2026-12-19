import React from "react"
import type { Metadata } from "next"
import "./styles.css"

const title = "ONCO-PRED DZ"
const description =
  "Plateforme nationale pour les professionnels de santé algériens, ONCO-PRED DZ suit les stocks de médicaments anticancéreux, prévoit les besoins et facilite les transferts interhospitaliers."

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
  title,
  description,
  icons: { icon: "/Flag_of_Algeria.svg" },
  openGraph: {
    title,
    description,
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="fr">
      <body className="min-h-screen bg-white text-zinc-950 antialiased">
        <div id="root">{children}</div>
      </body>
    </html>
  )
}
