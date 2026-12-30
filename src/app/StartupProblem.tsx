export function StartupProblem({ title, children }: { title: string; children: string }) {
  return (
    <main className="mx-auto max-w-xl p-8 pt-24">
      <h1 className="mb-4 text-4xl">{title}</h1>
      <p className="mb-6 text-dust">{children}</p>
      <button type="button" className="btn btn-main" onClick={() => location.reload()}>Reload the page</button>
    </main>
  )
}
