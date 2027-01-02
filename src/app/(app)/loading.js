export default function Loading() {
  return (
    <main role="status" className="mx-auto w-full max-w-xl space-y-4 p-4">
      <span className="sr-only">Loading</span>
      <div className="h-12 w-40 animate-pulse rounded-xl bg-raised motion-reduce:animate-none" />
      <div className="h-40 animate-pulse rounded-2xl bg-raised motion-reduce:animate-none" />
    </main>
  );
}
