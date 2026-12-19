import { useEffect, useRef, useState } from 'react'

import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import {
  AlertCircle,
  Bot,
  Loader2,
  MessageCircle,
  RefreshCw,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react'

import { sendChatMessage } from '@/lib/api/chatbot.server-fns'
import { errorMessage } from '@/lib/error-message'

const MAX_MESSAGE_LENGTH = 1000

const WELCOME_MESSAGES = {
  customer:
    'Halo! Saya LaundryHub Assistant untuk Klinik Laundry. Saya siap membantu informasi layanan, daftar harga, estimasi waktu, prosedur walk-in, dan cara cek status cucian Anda.',
  employee:
    'Halo! Saya LaundryHub Assistant. Saya dapat membantu panduan operasional karyawan: membuat akun pelanggan, mencatat pesanan walk-in, memperbarui status laundry, dan mencatat pembayaran.',
}

const SUGGESTED_QUESTIONS = {
  customer: [
    'Layanan laundry apa saja yang tersedia?',
    'Berapa harga Laundry Reguler dan Express?',
    'Bagaimana cara memesan laundry?',
    'Bagaimana cara cek status cucian saya?',
  ],
  employee: [
    'Bagaimana cara membuat akun pelanggan baru?',
    'Bagaimana cara mencatat pesanan walk-in?',
    'Bagaimana alur pembaruan status laundry?',
    'Bagaimana cara mencatat pembayaran pelanggan?',
  ],
}

export function ChatbotWidget({ role }) {
  const isAllowedRole = role === 'customer' || role === 'employee'
  const [open, setOpen] = useState(false)
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [errorInfo, setErrorInfo] = useState(null)
  const [messages, setMessages] = useState(() => [
    {
      id: 'welcome',
      sender: 'assistant',
      text: WELCOME_MESSAGES[role] ?? WELCOME_MESSAGES.customer,
      mode: 'welcome',
    },
  ])

  const reduceMotion = useReducedMotion()
  const scrollEndRef = useRef(null)
  const inputRef = useRef(null)
  const nextIdRef = useRef(1)

  function createMessageId(prefix) {
    const seq = nextIdRef.current
    nextIdRef.current += 1
    return `${prefix}-${seq}`
  }

  useEffect(() => {
    if (!open) return
    scrollEndRef.current?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' })
  }, [messages, loading, open, reduceMotion])

  useEffect(() => {
    if (!open) return undefined
    inputRef.current?.focus()
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setOpen(false)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [open])

  if (!isAllowedRole) return null

  const suggestions = SUGGESTED_QUESTIONS[role] ?? SUGGESTED_QUESTIONS.customer

  async function submitMessage(rawText) {
    const trimmed = rawText.trim()
    if (!trimmed || loading) return

    setErrorInfo(null)
    setInput('')
    const userMsg = {
      id: createMessageId('user'),
      sender: 'user',
      text: trimmed,
    }
    setMessages((prev) => [...prev, userMsg])
    setLoading(true)

    try {
      const response = await sendChatMessage({ data: { message: trimmed } })
      setMessages((prev) => [
        ...prev,
        {
          id: createMessageId('assistant'),
          sender: 'assistant',
          text: response.reply,
          mode: response.mode,
        },
      ])
    } catch (err) {
      setErrorInfo({
        message: errorMessage(err, 'Gagal menghubungi LaundryHub Assistant.'),
        retryText: trimmed,
      })
    } finally {
      setLoading(false)
    }
  }

  function handleFormSubmit(event) {
    event.preventDefault()
    submitMessage(input)
  }

  function handleRetry() {
    if (!errorInfo?.retryText || loading) return
    const textToRetry = errorInfo.retryText
    setErrorInfo(null)
    setLoading(true)
    sendChatMessage({ data: { message: textToRetry } })
      .then((response) => {
        setMessages((prev) => [
          ...prev,
          {
            id: `assistant-${Date.now()}`,
            sender: 'assistant',
            text: response.reply,
            mode: response.mode,
          },
        ])
      })
      .catch((err) => {
        setErrorInfo({
          message: errorMessage(err, 'Gagal menghubungi LaundryHub Assistant.'),
          retryText: textToRetry,
        })
      })
      .finally(() => {
        setLoading(false)
      })
  }

  return (
    <div className="fixed bottom-4 right-4 z-40 sm:bottom-6 sm:right-6">
      <AnimatePresence>
        {open ? (
          <motion.section
            role="dialog"
            aria-label="LaundryHub Assistant"
            initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 12, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.97 }}
            transition={{ duration: 0.18 }}
            className="mb-3 flex h-[min(34rem,calc(100vh-6.5rem))] w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-overlay sm:w-[390px]"
          >
            {/* Header */}
            <header className="flex items-center justify-between gap-3 border-b border-line bg-brand px-4 py-3 text-white">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white/15">
                  <Bot aria-hidden="true" className="size-5" />
                </span>
                <div className="min-w-0">
                  <h2 className="truncate text-sm font-bold leading-tight">
                    LaundryHub Assistant
                  </h2>
                  <p className="truncate text-xs text-white/85">
                    Klinik Laundry • {role === 'employee' ? 'Panduan Karyawan' : 'Bantuan Pelanggan'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Tutup asisten chat"
                className="grid size-8 shrink-0 place-items-center rounded-lg text-white/90 transition-colors hover:bg-white/15 hover:text-white"
              >
                <X aria-hidden="true" className="size-4" />
              </button>
            </header>

            {/* Privacy Notice */}
            <div className="flex items-start gap-2 border-b border-line bg-canvas px-3.5 py-2 text-[11px] leading-snug text-muted">
              <ShieldCheck aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-brand" />
              <span>
                Jangan bagikan kata sandi, OTP, atau data pribadi. Asisten tidak mengakses data pesanan pribadi Anda.
              </span>
            </div>

            {/* Messages */}
            <div
              data-lenis-prevent
              className="flex-1 space-y-3 overflow-y-auto px-3.5 py-3 text-sm"
            >
              {messages.map((msg) => {
                const isUser = msg.sender === 'user'
                return (
                  <div
                    key={msg.id}
                    className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[85%] whitespace-pre-line rounded-2xl px-3.5 py-2.5 leading-relaxed ${
                        isUser
                          ? 'rounded-br-sm bg-brand text-white'
                          : 'rounded-bl-sm border border-line bg-canvas text-ink'
                      }`}
                    >
                      {msg.text}
                      {!isUser && msg.mode === 'fallback' ? (
                        <span className="mt-1.5 block text-[10px] font-medium text-muted">
                          Mode FAQ Lokal
                        </span>
                      ) : null}
                    </div>
                  </div>
                )
              })}

              {/* Suggested questions (shown when only welcome message is present) */}
              {messages.length === 1 && !loading ? (
                <div className="space-y-1.5 pt-1">
                  <p className="text-xs font-semibold text-muted">Pertanyaan cepat:</p>
                  <div className="flex flex-wrap gap-1.5">
                    {suggestions.map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => submitMessage(q)}
                        className="rounded-lg border border-control bg-surface px-2.5 py-1.5 text-left text-xs font-medium text-ink transition-colors hover:border-brand hover:bg-brand-container/40 hover:text-brand-on-container"
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}

              {loading ? (
                <div className="flex justify-start">
                  <div className="inline-flex items-center gap-2 rounded-2xl rounded-bl-sm border border-line bg-canvas px-3.5 py-2.5 text-xs text-muted">
                    <Loader2 aria-hidden="true" className="size-3.5 animate-spin text-brand" />
                    <span>Mengetik jawaban...</span>
                  </div>
                </div>
              ) : null}

              {errorInfo ? (
                <div className="rounded-xl border border-danger/30 bg-danger-container/40 p-3 text-xs text-danger-on-container">
                  <div className="flex items-start gap-2">
                    <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-danger" />
                    <div className="min-w-0 flex-1 space-y-2">
                      <p>{errorInfo.message}</p>
                      <button
                        type="button"
                        onClick={handleRetry}
                        className="inline-flex items-center gap-1.5 rounded-md border border-danger/30 bg-surface px-2.5 py-1 font-semibold text-ink transition-colors hover:bg-canvas"
                      >
                        <RefreshCw aria-hidden="true" className="size-3" />
                        Coba lagi
                      </button>
                    </div>
                  </div>
                </div>
              ) : null}

              <div ref={scrollEndRef} />
            </div>

            {/* Input Form */}
            <form
              onSubmit={handleFormSubmit}
              className="border-t border-line bg-surface p-3"
            >
              <div className="flex items-center gap-2">
                <input
                  ref={inputRef}
                  type="text"
                  value={input}
                  maxLength={MAX_MESSAGE_LENGTH}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Tulis pertanyaan Anda..."
                  aria-label="Tulis pesan untuk LaundryHub Assistant"
                  disabled={loading}
                  className="h-10 min-w-0 flex-1 rounded-[10px] border border-control bg-canvas px-3 text-sm text-ink placeholder:text-muted focus:border-brand focus:outline-none disabled:opacity-60"
                />
                <button
                  type="submit"
                  disabled={loading || !input.trim()}
                  aria-label="Kirim pesan"
                  className="grid size-10 shrink-0 place-items-center rounded-[10px] bg-brand text-white transition-colors hover:bg-brand-dark disabled:cursor-not-allowed disabled:bg-brand-container disabled:text-brand-on-container"
                >
                  <Send aria-hidden="true" className="size-4" />
                </button>
              </div>
              <div className="mt-1 flex justify-end text-[10px] text-muted">
                {input.length}/{MAX_MESSAGE_LENGTH}
              </div>
            </form>
          </motion.section>
        ) : null}
      </AnimatePresence>

      {/* Floating Toggle Button */}
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          aria-label={open ? 'Tutup LaundryHub Assistant' : 'Buka LaundryHub Assistant'}
          className="inline-flex h-12 items-center gap-2 rounded-full border border-brand-dark/25 bg-brand px-4 text-sm font-semibold text-white shadow-overlay transition-transform hover:-translate-y-0.5 hover:bg-brand-dark active:translate-y-0"
        >
          {open ? (
            <X aria-hidden="true" className="size-5" />
          ) : (
            <MessageCircle aria-hidden="true" className="size-5" />
          )}
          <span className="hidden sm:inline">{open ? 'Tutup' : 'Tanya Asisten'}</span>
        </button>
      </div>
    </div>
  )
}
