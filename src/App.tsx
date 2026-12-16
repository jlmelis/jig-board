import { Route, Routes } from 'react-router'
import Header from './components/Header'
import NotFound from './routes/NotFound'
import Projects from './routes/Projects'

export default function App() {
  return (
    <>
      <Header />
      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
        <Routes>
          <Route path="/" element={<Projects />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
    </>
  )
}
