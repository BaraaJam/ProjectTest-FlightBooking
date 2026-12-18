import { useState } from "react";
import { Route, Routes, useLocation } from "react-router-dom";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import FlightsPage from "./pages/FlightsPage";
import BookingsPage from "./pages/BookingsPage";
import ChatWidget from "./components/ChatWidget";

function App() {
    const location = useLocation();
    const [isChatOpen, setIsChatOpen] = useState(false);

    return (
        <div className="flex min-h-screen flex-col text-slate-900">
            <Navbar onOpenChat={() => setIsChatOpen(true)} />

            <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
                {/* keyed by path so each route change gets a soft fade */}
                <div key={location.pathname} className="animate-fade-in">
                    <Routes>
                        <Route path="/" element={<FlightsPage />} />
                        <Route path="/bookings" element={<BookingsPage />} />
                    </Routes>
                </div>
            </main>
            <Footer />
            <ChatWidget isOpen={isChatOpen} onOpenChange={setIsChatOpen} />
        </div>
    );
}

export default App;
