import ReservationTimeline from "./components/timeline/ReservationTimeline.tsx";

function App() {
  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm">
        <div className="w-full max-w-6xl mx-auto px-4 py-4 sm:px-6 lg:px-8">
          <h1 className="text-2xl font-semibold text-gray-900 text-left">
            Reservation Timeline
          </h1>
        </div>
      </header>
      <main className="w-full px-4 py-5 sm:px-6 lg:px-8">
        <div className="w-full max-w-6xl mx-auto px-6">
          <ReservationTimeline />
        </div>
      </main>
    </div>
  );
}

export default App;
