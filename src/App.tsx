import { Route, Routes } from 'react-router'
import Header from './components/Header'
import NotFound from './routes/NotFound'
import Project from './routes/Project'
import Projects from './routes/Projects'
import RunDetail from './routes/RunDetail'

export default function App() {
  return (
    <>
      <Header />
      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
        <Routes>
          <Route path="/" element={<Projects />} />
          <Route path="/p/:id" element={<Project />} />
          <Route path="/p/:id/runs/:runId" element={<RunDetail />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
    </>
  )
}
