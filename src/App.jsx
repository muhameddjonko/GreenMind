import Header from './components/Header'
import Hero from './components/Hero'
import Features from './components/Features'
import JournalDemo from './components/JournalDemo'
import TherapistPortal from './components/TherapistPortal'
import Footer from './components/Footer'

export default function App() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-beige-50 via-white to-forest-50">
      <Header />
      <Hero />
      <Features />
      <JournalDemo />
      <TherapistPortal />
      <Footer />
    </div>
  )
}
