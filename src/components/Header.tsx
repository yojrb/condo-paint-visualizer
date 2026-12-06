export function Header() {
  return (
    <header className="border-b border-stone-200 bg-white">
      <div className="mx-auto max-w-[1500px] px-4 py-5 sm:px-6 lg:py-6">
        <h1 className="text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl">Condo Paint Visualizer</h1>
        <p className="mt-1 max-w-3xl text-stone-600 sm:text-lg">
          Explore proposed exterior paint colors for our community. Select a wall color and a siding color to preview different combinations on
          our actual buildings.
        </p>
      </div>
    </header>
  )
}
