import React from "react";
import { languages } from "../../utils/constants";

const MovieFilters = ({
  selectedLanguages = [],
  onToggleLanguage = () => {},
  onClear = () => {},
}) => {
  return (
    <div className="w-full md:w-1/4 p-4 space-y-6">
      <h2 className="text-2xl font-semibold">Filters</h2>

      {/* Language */}
      <div className="bg-white p-4 rounded-md">
        <div className="flex justify-between items-center mb-2">
          <span className="font-medium">Languages</span>
          <button type="button" onClick={onClear} className="text-[#f74362]">
            Clear
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {languages.map((lang) => (
            <button
              type="button"
              key={lang}
              aria-pressed={selectedLanguages.includes(lang)}
              onClick={() => onToggleLanguage(lang)}
              className={`border border-gray-200 text-[#f74362] px-3 py-1 text-sm rounded hover:bg-gray-100 ${
                selectedLanguages.includes(lang) ? "bg-pink-50 border-[#f74362]" : ""
              }`}
            >
              {lang}
            </button>
          ))}
        </div>
      </div>

    </div>
  );
};

export default MovieFilters;
