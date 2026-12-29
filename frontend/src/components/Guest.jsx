import { useEffect, useState } from "react";
import AuthForm from "./AuthForm.jsx";
import Icon from "./Icon.jsx";
import ReportView from "./ReportView.jsx";
import { SAMPLES } from "../samples/index.js";
import { formatDateTime, scoreTextClass } from "../lib/format.js";

export const PENDING_TOPIC_KEY = "pendingTopic"; // topic typed before logging in

// What visitors see before logging in: sample reports they can read in full.
// The URL hash holds the page (#login, #sample/<slug>) so Back and shared links work.
export default function Guest() {
  const [hash, setHash] = useState(window.location.hash);
  const [draft, setDraft] = useState("");

  useEffect(() => {
    const update = () => {
      setHash(window.location.hash);
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);

  const go = (next) => {
    window.location.hash = next;
  };
  const sample = SAMPLES.find((s) => hash === `#sample/${s.slug}`);

  if (hash === "#login") return <AuthForm onBack={() => go("")} />;

  function submit(e) {
    e.preventDefault();
    if (draft.trim()) sessionStorage.setItem(PENDING_TOPIC_KEY, draft.trim());
    go("login");
  }

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 flex items-center justify-between gap-gutter-sm border-b border-outline-variant bg-surface-container-low px-gutter-md py-3 sm:px-gutter-xl">
        <button type="button" onClick={() => go("")} className="flex items-center gap-gutter-sm">
          <span className="flex h-7 w-7 items-center justify-center rounded bg-primary text-on-primary" aria-hidden="true">
            <Icon name="travel_explore" size={18} />
          </span>
          <span className="whitespace-nowrap font-headline text-headline-sm text-on-surface">AI Research Tool</span>
        </button>
        <button type="button" onClick={() => go("login")} className="whitespace-nowrap rounded bg-primary px-3 py-1.5 font-label text-label-md text-on-primary hover:opacity-90">
          Log in
        </button>
      </header>

      {sample ? (
        <ReportView key={sample.slug} report={sample} onBack={() => go("")} />
      ) : (
        <main className="mx-auto flex max-w-5xl flex-col gap-section px-gutter-md py-gutter-lg sm:px-gutter-xl sm:py-gutter-xl">
          <section className="flex flex-col gap-gutter-lg">
            <div className="flex max-w-2xl flex-col gap-gutter-sm">
              <h1 className="font-display text-display-lg-mobile text-balance text-on-surface lg:text-display-lg">
                Turn topics into well-grounded research.
              </h1>
              <p className="font-body text-body-lg text-pretty text-on-surface-variant">
                Read the sample reports below without an account. Log in to research your own topic.
              </p>
            </div>
            <form onSubmit={submit} className="flex flex-col items-stretch gap-2 rounded-md border border-outline-variant bg-surface-container-lowest p-2 focus-within:border-primary sm:flex-row sm:items-center">
              <label htmlFor="guest-topic" className="sr-only">
                Research topic
              </label>
              <div className="flex flex-1 items-center gap-2.5 px-2.5">
                <Icon name="search" size={20} className="shrink-0 text-primary" />
                <input
                  id="guest-topic"
                  type="text"
                  value={draft}
                  maxLength={200}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="What would you like to research?"
                  className="w-full border-0 bg-transparent p-2 font-body text-body-lg text-on-surface placeholder:text-on-surface-variant focus:outline-none"
                />
              </div>
              <button type="submit" className="inline-flex shrink-0 items-center justify-center gap-gutter-sm rounded bg-primary px-gutter-lg py-3 font-label text-label-lg text-on-primary hover:opacity-90">
                <Icon name="auto_awesome" />
                Log in to generate
              </button>
            </form>
          </section>

          <section aria-labelledby="samples-heading" className="flex flex-col gap-gutter-md">
            <h2 id="samples-heading" className="font-headline text-headline-md text-on-surface">
              Sample reports
            </h2>
            <div className="grid grid-cols-1 gap-gutter-md md:grid-cols-3">
              {SAMPLES.map((s) => (
                <a key={s.slug} href={`#sample/${s.slug}`} className="flex flex-col gap-gutter-sm rounded-md border border-outline-variant bg-surface-container-lowest p-gutter-md transition-colors duration-100 hover:border-primary">
                  <span className="font-mono text-mono-sm text-on-surface-variant">{formatDateTime(s.created_at)}</span>
                  <h3 className="font-headline text-headline-sm text-on-surface">{s.topic}</h3>
                  <span className="mt-auto flex items-center justify-between border-t border-outline-variant pt-gutter-sm font-mono text-mono-sm text-on-surface-variant">
                    <span>{s.sources.length} sources</span>
                    <span className={scoreTextClass(s.score)}>Critic {s.score}/10</span>
                  </span>
                </a>
              ))}
            </div>
          </section>
        </main>
      )}
    </div>
  );
}
