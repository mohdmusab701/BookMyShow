import { events } from "../utils/constants";

const LiveEvents = () => {
  return (
    <section id="events" className="bms-section scroll-mt-36 bg-[var(--bms-background)]" aria-labelledby="events-title">
      <div className="bms-page-width">
        <div className="bms-section-heading">
          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-[var(--bms-primary)]">More than movies</p>
            <h2 id="events-title" className="bms-section-title">Explore live experiences</h2>
            <p className="bms-section-subtitle">Discover categories for your next night out.</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-5">
          {events.map((event, index) => (
            <div className="bms-card-hover group overflow-hidden rounded-2xl bg-white shadow-sm" key={event.title || index}>
              <img
                src={event.img}
                alt={event.title}
                loading="lazy"
                className="aspect-[4/5] w-full object-cover transition duration-500 group-hover:scale-[1.03]"
              />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default LiveEvents;