
function NotFoundPage({ onGoHome }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#070b16] px-6 text-white">
      <div className="max-w-md text-center">
        <p className="text-sm font-semibold uppercase tracking-widest text-emerald-400">
          ConstructSafe AI
        </p>
        <h1 className="mt-5 text-5xl font-bold">404</h1>
        <p className="mt-4 text-slate-400">
          This page doesn't exist or may have moved.
        </p>
        <button
          type="button"
          onClick={onGoHome}
          className="mt-7 rounded-xl bg-emerald-400 px-6 py-3 font-semibold text-slate-950 hover:bg-emerald-300"
        >
          Return home
        </button>
      </div>
    </main>
  );
}

export default NotFoundPage;
