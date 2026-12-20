import {
  LEGAL_BANNER,
  LEGAL_LAST_UPDATED,
  LEGAL_VERSION,
  PRIVACY_SECTIONS,
} from '../content/legal'

/** PrivacyPolicy renders the public sandbox privacy policy. */
export const PrivacyPolicy = () => (
  <main className="mx-auto max-w-2xl px-5 py-10 text-gray-700 dark:text-gray-200">
    <h1 className="text-2xl font-semibold text-gray-950 dark:text-white">Privacy policy</h1>
    <p
      role="note"
      className="mt-4 rounded-2xl border border-amber-500/40 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:bg-amber-500/10 dark:text-amber-200"
    >
      {LEGAL_BANNER}
    </p>
    <p className="mt-4 text-xs text-gray-500 dark:text-gray-400">
      Version {LEGAL_VERSION}. Last updated {LEGAL_LAST_UPDATED}.
    </p>
    {PRIVACY_SECTIONS.map((section) => (
      <section key={section.heading} className="mt-6">
        <h2 className="text-lg font-semibold text-gray-950 dark:text-white">{section.heading}</h2>
        {section.paragraphs.map((paragraph) => (
          <p key={paragraph} className="mt-2 text-sm">
            {paragraph}
          </p>
        ))}
      </section>
    ))}
  </main>
)
