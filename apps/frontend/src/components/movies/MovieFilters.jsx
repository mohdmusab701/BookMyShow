const MovieFilters = ({
  availableLanguages = [],
  selectedLanguages = [],
  onToggleLanguage = () => {},
  onClear = () => {},
}) => {
  return (
    <aside className="space-y-4 md:sticky md:top-[154px] md:self-start">
      <div className="bms-surface p-5">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h2 className="font-bold">Languages</h2>
            <p className="mt-1 text-xs text-gray-500">Filter available titles</p>
          </div>
          <button type="button" onClick={onClear} disabled={selectedLanguages.length === 0} className="text-xs font-semibold text-[var(--bms-primary)] transition hover:underline disabled:cursor-not-allowed disabled:opacity-40">
            Clear
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {availableLanguages.map((lang) => (
            <button
              type="button"
              key={lang}
              aria-pressed={selectedLanguages.includes(lang)}
              onClick={() => onToggleLanguage(lang)}
              className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                selectedLanguages.includes(lang)
                  ? "border-[var(--bms-primary)] bg-rose-50 text-[var(--bms-primary)]"
                  : "border-gray-200 text-gray-600 hover:border-rose-200 hover:bg-rose-50/50"
              }`}
            >
              {lang}
            </button>
          ))}
          {availableLanguages.length === 0 && (
            <p className="text-sm text-gray-500">Language filters will appear when movies are available.</p>
          )}
        </div>
      </div>
    </aside>
  );
};

export default MovieFilters;
