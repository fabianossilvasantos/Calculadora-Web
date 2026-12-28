import { Calculator } from './components/Calculator'

function LogoMark() {
  return (
    <span
      aria-hidden="true"
      className="flex h-10 w-10 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-lg shadow-indigo-500/20"
    >
      <svg
        className="h-5 w-5"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <rect x="4" y="2" width="16" height="20" rx="2.5" />
        <path d="M8 6h8" />
        <path d="M8 11h.01" />
        <path d="M12 11h.01" />
        <path d="M16 11h.01" />
        <path d="M8 15h.01" />
        <path d="M12 15h.01" />
        <path d="M16 15h.01" />
        <path d="M8 19h4" />
      </svg>
    </span>
  )
}

const SHORTCUTS: { keys: string; label: string }[] = [
  { keys: '0–9', label: 'Números' },
  { keys: '+ − × ÷', label: 'Operações' },
  { keys: 'Enter', label: 'Resultado' },
  { keys: 'Esc', label: 'Limpar' },
  { keys: '%', label: 'Porcentagem' },
  { keys: '⌫', label: 'Apagar dígito' },
]

function ShortcutList() {
  return (
    <div className="rounded-3xl border border-white/70 bg-white/60 p-5 shadow-sm shadow-slate-200/60 backdrop-blur">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
        Atalhos do teclado
      </p>
      <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-sm text-slate-600">
        {SHORTCUTS.map(({ keys, label }) => (
          <li key={label} className="flex items-center gap-2">
            <kbd className="rounded-lg border border-slate-200 bg-white px-2 py-1 font-mono text-xs font-semibold text-slate-800 shadow-sm">
              {keys}
            </kbd>
            <span>{label}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

export default function App() {
  return (
    <div className="relative isolate flex min-h-dvh flex-col overflow-x-clip bg-slate-50 text-slate-900 antialiased">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div className="absolute -left-32 -top-32 h-96 w-96 rounded-full bg-indigo-200/60 blur-3xl" />
        <div className="absolute -bottom-40 -right-24 h-[28rem] w-[28rem] rounded-full bg-sky-200/50 blur-3xl" />
        <div className="absolute left-1/2 top-1/3 h-72 w-72 -translate-x-1/2 rounded-full bg-violet-100/70 blur-3xl" />
      </div>

      <header className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-4 pt-6 sm:pt-8">
        <div className="flex items-center gap-3">
          <LogoMark />
          <h1 className="text-lg font-semibold tracking-tight text-slate-950 sm:text-xl">
            Calculadora
          </h1>
        </div>
        <span className="hidden items-center rounded-full border border-slate-200 bg-white/70 px-3 py-1 text-xs font-medium text-slate-600 shadow-sm backdrop-blur sm:inline-flex">
          React · TypeScript · Tailwind
        </span>
      </header>

      <main className="mx-auto grid w-full max-w-5xl flex-1 items-center gap-8 px-4 py-6 sm:py-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,400px)] lg:gap-12 lg:py-12">
        <div className="mb-0 text-center lg:hidden">
          <h2 className="text-2xl font-semibold leading-tight tracking-tight text-slate-950 sm:text-3xl">
            Contas simples, sem ruído.
          </h2>
          <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-slate-600">
            As quatro operações do dia a dia, com porcentagem, teclado completo e leitura limpa do
            resultado.
          </p>
        </div>

        <div className="hidden lg:flex lg:flex-col lg:gap-6">
          <span className="inline-flex w-fit items-center rounded-full border border-indigo-200 bg-white/70 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-indigo-700 shadow-sm backdrop-blur">
            Projeto de portfólio
          </span>
          <div className="space-y-4">
            <h2 className="text-4xl font-semibold leading-[1.05] tracking-tight text-slate-950 xl:text-5xl">
              Contas do dia a dia,
              <br />
              <span className="text-indigo-600">sem ruído.</span>
            </h2>
            <p className="max-w-md text-base leading-relaxed text-slate-600">
              Uma calculadora focada no essencial: as quatro operações, porcentagem e um teclado que
              responde tanto ao toque quanto às teclas do computador.
            </p>
          </div>
          <ShortcutList />
        </div>

        <Calculator />
      </main>

      <footer className="mx-auto w-full max-w-5xl px-4 pb-6 text-center text-xs text-slate-500 sm:pb-8">
        Calculadora de portfólio · lógica pura em TypeScript, testada com Vitest.
      </footer>
    </div>
  )
}
