import type { Metadata, Viewport } from "next";
import PreventPagePinchZoom from "@/components/prevent-page-pinch-zoom";
import "maplibre-gl/dist/maplibre-gl.css";
import "leaflet/dist/leaflet.css";
import "./globals.css";
export const metadata: Metadata = { title: "CampusRoute+ | Your journey, in view", description: "A university route and transport coordination application.", manifest: "/manifest.webmanifest", icons:{icon:"/uog-emblem.jpg",apple:"/uog-emblem.jpg"} };
export const viewport: Viewport = { themeColor:"#0b1730", width:"device-width", initialScale:1, maximumScale:1, userScalable:false };
export default function RootLayout({children}:{children:React.ReactNode}) {return <html lang="en"><body><PreventPagePinchZoom/>{children}</body></html>}
