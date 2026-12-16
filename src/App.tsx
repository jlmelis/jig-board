import { Route, Routes } from 'react-router'

function Placeholder() {
  return (
    <main className="mx-auto max-w-5xl p-6">
      <h1 className="text-xl font-semibold tracking-tight">jig-board</h1>
      <p className="mt-1 text-sm text-muted">Scaffold. The intents build the rest.</p>
    </main>
  )
}

export default function App() {
  return (
    <Routes>
      <Route path="*" element={<Placeholder />} />
    </Routes>
  )
}
