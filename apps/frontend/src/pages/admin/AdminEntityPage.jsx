import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FiEdit2, FiPlus, FiSearch, FiX } from "react-icons/fi";
import toast from "react-hot-toast";
import {
  createAdminMovie,
  createAdminScreen,
  createAdminShow,
  createAdminTheater,
  deleteAdminShow,
  getAdminMovies,
  getAdminScreens,
  getAdminShows,
  getAdminTheaters,
  setAdminMovieStatus,
  setAdminScreenStatus,
  setAdminShowStatus,
  setAdminTheaterStatus,
  updateAdminMovie,
  updateAdminScreen,
  updateAdminShow,
  updateAdminTheater,
} from "../../apis";

const pageInfo = {
  movies: { title: "Movies", subtitle: "Manage the catalogue shown to customers." },
  theaters: { title: "Theatres", subtitle: "Manage theatre locations and availability." },
  screens: { title: "Screens", subtitle: "Configure seat rows and price categories for each theatre screen." },
  shows: { title: "Showtimes", subtitle: "Schedule screenings and review seat availability." },
};

const splitList = (value) => value.split(",").map((item) => item.trim()).filter(Boolean);
const toDateInput = (value) => {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString().slice(0, 10);
};
const toShowDateInput = (value) => {
  const match = /^(\d{2})-(\d{2})-(\d{4})$/.exec(value || "");
  return match ? `${match[3]}-${match[2]}-${match[1]}` : "";
};
const fromDateInput = (value) => {
  const [year, month, day] = value.split("-");
  return `${day}-${month}-${year}`;
};
const rowsToText = (rows = []) => rows.map((row) => `${row.row}, ${row.type}, ${row.seats}`).join("\n");
const rowsFromText = (text) => text.split(/\r?\n/).filter(Boolean).map((line) => {
  const [row, type, seats] = line.split(/[,\s]+/).filter(Boolean);
  return { row: row?.toUpperCase(), type: type?.toUpperCase(), seats: Number(seats) };
});

const emptyValues = (type) => {
  if (type === "movies") return {
    title: "", description: "", duration: "", genre: "", releaseDate: "", languages: "",
    certification: "", posterUrl: "", rating: "0", votes: "0", format: "2D",
  };
  if (type === "theaters") return { name: "", location: "", logo: "", city: "", state: "" };
  if (type === "screens") return { theater: "", name: "", rows: "A, NORMAL, 20\nB, EXECUTIVE, 20\nC, PREMIUM, 10" };
  return {
    movie: "", theater: "", screenId: "", date: "", startTime: "", format: "2D",
    audioType: "Dolby Atmos", normalPrice: "180", executivePrice: "290", premiumPrice: "510",
  };
};

const AdminEntityPage = ({ type }) => {
  const info = pageInfo[type];
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [stableSearch, setStableSearch] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [dialog, setDialog] = useState(null);
  const [form, setForm] = useState(() => emptyValues(type));

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setStableSearch(search.trim());
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  const getList = {
    movies: getAdminMovies,
    theaters: getAdminTheaters,
    screens: getAdminScreens,
    shows: getAdminShows,
  }[type];
  const query = useQuery({
    queryKey: ["admin-list", type, page, stableSearch, status],
    queryFn: async () => (await getList({
      page,
      limit: 12,
      search: stableSearch || undefined,
      status: status || undefined,
    })).data,
  });
  const movieOptionsQuery = useQuery({
    queryKey: ["admin-form-movies"],
    queryFn: async () => (await getAdminMovies({ page: 1, limit: 100, status: "ACTIVE" })).data.items,
    enabled: type === "shows",
  });
  const theaterOptionsQuery = useQuery({
    queryKey: ["admin-form-theaters"],
    queryFn: async () => (await getAdminTheaters({ page: 1, limit: 100, status: "ACTIVE" })).data.items,
    enabled: type === "shows" || type === "screens",
  });
  const screenOptionsQuery = useQuery({
    queryKey: ["admin-form-screens", form.theater],
    queryFn: async () => (await getAdminScreens({
      page: 1, limit: 100, status: "ACTIVE", theaterId: form.theater || undefined,
    })).data.items,
    enabled: type === "shows" && Boolean(form.theater),
  });

  const saveMutation = useMutation({
    mutationFn: ({ id, data }) => {
      if (type === "movies") return id ? updateAdminMovie(id, data) : createAdminMovie(data);
      if (type === "theaters") return id ? updateAdminTheater(id, data) : createAdminTheater(data);
      if (type === "screens") return id ? updateAdminScreen(id, data) : createAdminScreen(data);
      return id ? updateAdminShow(id, data) : createAdminShow(data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-list", type] });
      queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
      setDialog(null);
      toast.success(`${info.title.slice(0, -1)} saved`);
    },
    onError: (error) => toast.error(error?.response?.data?.message || `Could not save ${info.title.toLowerCase()}`),
  });
  const statusMutation = useMutation({
    mutationFn: ({ item, nextStatus }) => {
      if (type === "movies") return setAdminMovieStatus(item._id, nextStatus);
      if (type === "theaters") return setAdminTheaterStatus(item._id, nextStatus);
      if (type === "shows") return setAdminShowStatus(item._id, nextStatus);
      return setAdminScreenStatus(item._id, nextStatus);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-list", type] });
      queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
      toast.success("Status updated");
    },
    onError: (error) => toast.error(error?.response?.data?.message || "Could not update status"),
  });
  const deleteMutation = useMutation({
    mutationFn: deleteAdminShow,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-list", type] });
      queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
      toast.success("Showtime deleted");
    },
    onError: (error) => toast.error(error?.response?.data?.message || "Could not delete showtime"),
  });

  const items = query.data?.items ?? [];
  const maxPages = query.data?.pages ?? 1;
  const openNew = () => {
    setForm(emptyValues(type));
    setDialog({ mode: "create", item: null });
  };
  const openEdit = (item) => {
    if (type === "movies") {
      setForm({
        ...item,
        releaseDate: toDateInput(item.releaseDate),
        genre: item.genre?.join(", ") || "",
        languages: item.languages?.join(", ") || "",
        format: item.format?.join(", ") || "",
      });
    } else if (type === "theaters") {
      setForm({ name: item.name, location: item.location, logo: item.logo, city: item.city, state: item.state });
    } else if (type === "screens") {
      setForm({ theater: item.theater?._id || item.theater, name: item.name, rows: rowsToText(item.rows) });
    } else {
      setForm({
        movie: item.movie?._id || item.movie,
        theater: item.theater?._id || item.theater,
        screenId: item.screen?._id || item.screen || "",
        date: toShowDateInput(item.date),
        startTime: item.startTime || "",
        format: item.format || "2D",
        audioType: item.audioType || "",
        normalPrice: String(item.priceMap?.NORMAL ?? ""),
        executivePrice: String(item.priceMap?.EXECUTIVE ?? ""),
        premiumPrice: String(item.priceMap?.PREMIUM ?? ""),
      });
    }
    setDialog({ mode: "edit", item });
  };

  const payloadFromForm = () => {
    if (type === "movies") return {
      title: form.title,
      description: form.description,
      duration: form.duration,
      genre: splitList(form.genre),
      languages: splitList(form.languages),
      format: splitList(form.format),
      releaseDate: form.releaseDate,
      certification: form.certification,
      posterUrl: form.posterUrl,
      rating: Number(form.rating),
      votes: Number(form.votes),
    };
    if (type === "theaters") return form;
    if (type === "screens") return {
      theater: form.theater,
      name: form.name,
      rows: rowsFromText(form.rows),
    };
    const theater = theaterOptionsQuery.data?.find((item) => item._id === form.theater);
    return {
      movie: form.movie,
      theater: form.theater,
      screenId: form.screenId,
      location: theater?.location || "",
      date: fromDateInput(form.date),
      startTime: form.startTime,
      format: form.format,
      audioType: form.audioType,
      priceMap: {
        NORMAL: Number(form.normalPrice),
        EXECUTIVE: Number(form.executivePrice),
        PREMIUM: Number(form.premiumPrice),
      },
    };
  };

  const submit = (event) => {
    event.preventDefault();
    saveMutation.mutate({ id: dialog?.item?._id, data: payloadFromForm() });
  };
  const field = (name, label, options = {}) => (
    <label key={name} className={`block ${options.wide ? "sm:col-span-2" : ""}`}>
      <span className="mb-1.5 block text-xs font-semibold text-gray-600">{label}</span>
      {options.select ? (
        <select
          required={options.required !== false}
          disabled={options.disabled}
          value={form[name] ?? ""}
          onChange={(event) => setForm((current) => ({ ...current, [name]: event.target.value, ...(name === "theater" && type === "shows" ? { screenId: "" } : {}) }))}
          className="h-11 w-full rounded-xl border border-gray-200 bg-white px-3 text-sm"
        >
          <option value="">{options.placeholder || `Select ${label.toLowerCase()}`}</option>
          {options.select.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
      ) : options.multiline ? (
        <textarea
          required={options.required !== false}
          rows={options.rows || 3}
          value={form[name] ?? ""}
          onChange={(event) => setForm((current) => ({ ...current, [name]: event.target.value }))}
          placeholder={options.placeholder}
          className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm"
        />
      ) : (
        <input
          required={options.required !== false}
          type={options.inputType || "text"}
          min={options.min}
          max={options.max}
          step={options.step}
          value={form[name] ?? ""}
          onChange={(event) => setForm((current) => ({ ...current, [name]: event.target.value }))}
          placeholder={options.placeholder}
          className="h-11 w-full rounded-xl border border-gray-200 bg-white px-3 text-sm"
        />
      )}
    </label>
  );

  const formFields = (() => {
    const getOptionsPlaceholder = (query, label) => {
      if (query.isLoading) return `Loading ${label}...`;
      if (query.isError) return `Could not load ${label}`;
      if (!query.data?.length) return `No active ${label} available`;
      return `Select ${label}`;
    };
    if (type === "movies") return [
      field("title", "Title"),
      field("duration", "Duration (e.g. 2h 15m)"),
      field("genre", "Genres (comma-separated)"),
      field("languages", "Languages (comma-separated)"),
      field("releaseDate", "Release date", { inputType: "date" }),
      field("certification", "Certification"),
      field("rating", "Rating", { inputType: "number", min: 0, max: 10, step: 0.1 }),
      field("votes", "Votes", { inputType: "number", min: 0 }),
      field("format", "Formats (comma-separated)"),
      field("posterUrl", "Poster image URL", { wide: true }),
      field("description", "Description", { wide: true, multiline: true, rows: 4 }),
    ];
    if (type === "theaters") return [
      field("name", "Theatre name"),
      field("location", "Location"),
      field("city", "City"),
      field("state", "State"),
      field("logo", "Logo URL", { wide: true }),
    ];
    if (type === "screens") return [
      field("theater", "Theatre", {
        select: (theaterOptionsQuery.data || []).map((item) => ({ value: item._id, label: `${item.name} · ${item.city}` })),
        placeholder: getOptionsPlaceholder(theaterOptionsQuery, "theatres"),
      }),
      field("name", "Screen name"),
      field("rows", "Seat rows", { wide: true, multiline: true, rows: 5, placeholder: "A, NORMAL, 20\nB, EXECUTIVE, 20\nC, PREMIUM, 10" }),
      <p key="rows-help" className="text-xs leading-5 text-gray-500 sm:col-span-2">One row per line: row label, seat category (NORMAL, EXECUTIVE, PREMIUM), seat count.</p>,
    ];
    return [
      field("movie", "Movie", {
        select: (movieOptionsQuery.data || []).map((item) => ({ value: item._id, label: item.title })),
        placeholder: getOptionsPlaceholder(movieOptionsQuery, "movies"),
      }),
      field("theater", "Theatre", {
        select: (theaterOptionsQuery.data || []).map((item) => ({ value: item._id, label: `${item.name} · ${item.city}` })),
        placeholder: getOptionsPlaceholder(theaterOptionsQuery, "theatres"),
      }),
      field("screenId", "Screen", {
        select: (screenOptionsQuery.data || []).map((item) => ({ value: item._id, label: item.name })),
        disabled: !form.theater || screenOptionsQuery.isLoading,
        placeholder: !form.theater
          ? "Select theatre first"
          : getOptionsPlaceholder(screenOptionsQuery, "screens"),
      }),
      field("date", "Show date", { inputType: "date", min: "2026-12-26" }),
      field("startTime", "Start time (e.g. 10:30 AM)"),
      field("format", "Format", { select: ["2D", "3D", "IMAX", "PVR PXL"].map((item) => ({ value: item, label: item })) }),
      field("audioType", "Audio type"),
      field("normalPrice", "Normal seat price", { inputType: "number", min: 0, step: 1 }),
      field("executivePrice", "Executive seat price", { inputType: "number", min: 0, step: 1 }),
      field("premiumPrice", "Premium seat price", { inputType: "number", min: 0, step: 1 }),
    ];
  })();

  const movieColumns = [
    { label: "Movie", render: (item) => <div className="flex items-center gap-3"><img src={item.posterUrl} alt="" className="h-12 w-9 rounded-lg object-cover" loading="lazy" /><div><p className="font-semibold">{item.title}</p><p className="mt-1 text-xs text-gray-500">{item.genre?.join(" · ")}</p></div></div> },
    { label: "Rating", render: (item) => `${Number(item.rating).toFixed(1)} / 10` },
    { label: "Release", render: (item) => new Date(item.releaseDate).toLocaleDateString() },
    { label: "Status", render: (item) => <StatusBadge status={item.status} /> },
  ];
  const theaterColumns = [
    { label: "Theatre", render: (item) => <><p className="font-semibold">{item.name}</p><p className="mt-1 text-xs text-gray-500">{item.location}</p></> },
    { label: "City / State", render: (item) => `${item.city}, ${item.state}` },
    { label: "Status", render: (item) => <StatusBadge status={item.status} /> },
  ];
  const screenColumns = [
    { label: "Screen", render: (item) => <><p className="font-semibold">{item.name}</p><p className="mt-1 text-xs text-gray-500">{item.theater?.name} · {item.theater?.city}</p></> },
    { label: "Seats", render: (item) => item.rows?.reduce((sum, row) => sum + row.seats, 0) || 0 },
    { label: "Rows", render: (item) => item.rows?.length || 0 },
    { label: "Status", render: (item) => <StatusBadge status={item.status} /> },
  ];
  const showColumns = [
    { label: "Movie / Theatre", render: (item) => <><p className="font-semibold">{item.movie?.title || "Movie unavailable"}</p><p className="mt-1 text-xs text-gray-500">{item.theater?.name} · {item.screen?.name || "Screen not assigned"}</p></> },
    { label: "Date / time", render: (item) => `${item.date} · ${item.startTime}` },
    { label: "Format", render: (item) => item.format },
    { label: "Seats", render: (item) => {
      const seats = item.seatLayout?.flatMap((row) => row.seats) || [];
      const available = seats.filter((seat) => seat.status === "AVAILABLE").length;
      return `${available} available / ${seats.length}`;
    } },
    { label: "Status", render: (item) => <StatusBadge status={item.status || "SCHEDULED"} /> },
  ];
  const columns = { movies: movieColumns, theaters: theaterColumns, screens: screenColumns, shows: showColumns }[type];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.15em] text-[var(--bms-primary)]">Management</p>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">{info.title}</h1>
          <p className="mt-2 text-sm text-gray-500">{info.subtitle}</p>
        </div>
        <button type="button" className="bms-button-primary" onClick={openNew}>
          <FiPlus aria-hidden="true" /> Add {type === "shows" ? "showtime" : type.slice(0, -1)}
        </button>
      </div>

      <div className="bms-surface flex flex-wrap items-center gap-3 p-3">
        <label className="relative min-w-[220px] flex-1">
          <FiSearch aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={`Search ${info.title.toLowerCase()}...`} className="h-10 w-full rounded-xl border border-gray-200 pl-9 pr-3 text-sm" />
        </label>
        <label className="sr-only" htmlFor={`${type}-status`}>Filter by status</label>
        <select id={`${type}-status`} value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }} className="h-10 rounded-xl border border-gray-200 bg-white px-3 text-sm">
          <option value="">All statuses</option>
          {(type === "shows" ? ["SCHEDULED", "CANCELLED"] : ["ACTIVE", "INACTIVE"]).map((value) => <option key={value} value={value}>{value}</option>)}
        </select>
      </div>

      <div className="bms-surface overflow-hidden">
        {query.isLoading ? (
          <div className="space-y-3 p-5">{Array.from({ length: 5 }, (_, i) => <div key={i} className="bms-skeleton h-12 rounded-lg" />)}</div>
        ) : query.isError ? (
          <div role="alert" className="p-6"><p className="font-semibold">Could not load {info.title.toLowerCase()}.</p><p className="mt-1 text-sm text-gray-500">{query.error?.response?.data?.message || "Try again."}</p><button className="bms-button-secondary mt-4" onClick={() => query.refetch()}>Retry</button></div>
        ) : items.length === 0 ? (
          <div className="p-10 text-center"><p className="font-semibold">No {info.title.toLowerCase()} found</p><p className="mt-1 text-sm text-gray-500">Add a record or change your filters.</p></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="bg-gray-50 text-xs font-semibold uppercase tracking-wide text-gray-500">
                <tr>{columns.map((column) => <th key={column.label} className="px-5 py-3">{column.label}</th>)}<th className="px-5 py-3 text-right">Actions</th></tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {items.map((item) => (
                  <tr key={item._id} className="hover:bg-gray-50/70">
                    {columns.map((column) => <td key={column.label} className="px-5 py-4 align-middle">{column.render(item)}</td>)}
                    <td className="px-5 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button type="button" className="bms-button-secondary min-h-9 px-3 text-xs" onClick={() => openEdit(item)}><FiEdit2 aria-hidden="true" /> Edit</button>
                        {type === "shows" ? (
                          <>
                            <button
                              type="button"
                              disabled={statusMutation.isPending}
                              className="min-h-9 rounded-xl border border-gray-200 px-3 text-xs font-semibold text-gray-600 hover:bg-gray-50 disabled:opacity-50"
                              onClick={() => statusMutation.mutate({ item, nextStatus: item.status === "CANCELLED" ? "SCHEDULED" : "CANCELLED" })}
                            >
                              {item.status === "CANCELLED" ? "Reschedule" : "Cancel"}
                            </button>
                            <button type="button" className="min-h-9 rounded-xl border border-rose-100 px-3 text-xs font-semibold text-rose-600 hover:bg-rose-50" onClick={() => window.confirm("Delete this showtime? Any booking prevents deletion.") && deleteMutation.mutate(item._id)}>Delete</button>
                          </>
                        ) : (
                          <button
                            type="button"
                            disabled={statusMutation.isPending}
                            className="min-h-9 rounded-xl border border-gray-200 px-3 text-xs font-semibold text-gray-600 hover:bg-gray-50 disabled:opacity-50"
                            onClick={() => statusMutation.mutate({ item, nextStatus: item.status === "INACTIVE" ? "ACTIVE" : "INACTIVE" })}
                          >
                            {item.status === "INACTIVE" ? "Activate" : "Archive"}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="flex items-center justify-between border-t border-gray-100 px-5 py-3 text-xs text-gray-500">
          <span>{query.data?.total ?? 0} records</span>
          <div className="flex items-center gap-2">
            <button type="button" className="bms-button-secondary min-h-8 px-3 text-xs" disabled={page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))}>Previous</button>
            <span>Page {page} of {maxPages}</span>
            <button type="button" className="bms-button-secondary min-h-8 px-3 text-xs" disabled={page >= maxPages} onClick={() => setPage((value) => Math.min(maxPages, value + 1))}>Next</button>
          </div>
        </div>
      </div>

      {dialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-3 sm:p-6" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && setDialog(null)}>
          <section role="dialog" aria-modal="true" aria-labelledby="admin-form-title" className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
            <div className="sticky top-0 flex items-center justify-between border-b border-gray-100 bg-white px-5 py-4">
              <div><h2 id="admin-form-title" className="font-bold">{dialog.mode === "create" ? "Add" : "Edit"} {type === "shows" ? "showtime" : type.slice(0, -1)}</h2><p className="mt-1 text-xs text-gray-500">Changes are saved to the application database.</p></div>
              <button type="button" aria-label="Close dialog" className="rounded-lg p-2 text-gray-500 hover:bg-gray-100" onClick={() => setDialog(null)}><FiX /></button>
            </div>
            <form onSubmit={submit} className="p-5">
              <div className="grid gap-4 sm:grid-cols-2">{formFields}</div>
              <div className="mt-6 flex justify-end gap-2 border-t border-gray-100 pt-4">
                <button type="button" className="bms-button-secondary" onClick={() => setDialog(null)}>Cancel</button>
                <button type="submit" className="bms-button-primary" disabled={saveMutation.isPending}>{saveMutation.isPending ? "Saving..." : "Save changes"}</button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
};

const StatusBadge = ({ status }) => {
  const active = status === "ACTIVE" || status === "SCHEDULED";
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold ${active ? "bg-emerald-50 text-emerald-700" : "bg-gray-100 text-gray-500"}`}>{status || "ACTIVE"}</span>;
};

export default AdminEntityPage;
