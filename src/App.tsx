import { Header } from './components/Header'
import { PaintVisualizer } from './components/PaintVisualizer'
import { ToastProvider } from './components/Toast'

export default function App() {
  return (
    <ToastProvider>
      <div className="min-h-dvh">
        <Header />
        <PaintVisualizer />
      </div>
    </ToastProvider>
  )
}
