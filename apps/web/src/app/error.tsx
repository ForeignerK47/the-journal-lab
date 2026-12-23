"use client";
export default function Failure({ reset }: { reset: () => void }) {
  return (
    <main>
      <h1>Unable to open this view</h1>
      <button onClick={reset}>Try again</button>
    </main>
  );
}
