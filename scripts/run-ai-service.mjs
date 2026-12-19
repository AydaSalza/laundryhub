import { spawn } from 'node:child_process'
import process from 'node:process'

// Layanan AI Chatbot berjalan terpisah dari aplikasi utama pada port 8001.
const python = process.platform === 'win32'
  ? '.venv\\Scripts\\python.exe'
  : '.venv/bin/python'

const child = spawn(
  python,
  ['-m', 'uvicorn', 'app.main:app', '--host', '127.0.0.1', '--port', '8001', '--reload'],
  { cwd: 'AI-service', stdio: 'inherit' },
)

child.on('exit', (code, signal) => {
  if (signal) process.kill(process.pid, signal)
  else process.exit(code ?? 0)
})
