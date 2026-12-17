import { spawn } from 'node:child_process'
import process from 'node:process'

// Layanan prediksi berjalan terpisah dari aplikasi utama. Kartu "Prediksi Pesanan"
// memanggilnya lewat /api/forecast, jadi proses ini harus hidup saat kartu dipakai.
const python = process.platform === 'win32'
  ? '.venv\\Scripts\\python.exe'
  : '.venv/bin/python'

const child = spawn(
  python,
  ['-m', 'uvicorn', 'main:app', '--host', '127.0.0.1', '--port', '8000', '--reload'],
  { cwd: 'forecasting-api', stdio: 'inherit' },
)

child.on('exit', (code, signal) => {
  if (signal) process.kill(process.pid, signal)
  else process.exit(code ?? 0)
})
