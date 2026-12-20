import Slider from "react-slick";
import { useNavigate } from "react-router-dom";
import { banners } from "../../utils/constants";

const BannerSlider = () => {
  const navigate = useNavigate();
  const settings = {
    slidesToShow: 1,
    infinite: true,
    autoplay: true,
    autoplaySpeed: 5200,
    speed: 650,
    arrows: true,
    dots: true,
    pauseOnHover: true,
    pauseOnFocus: true,
    lazyLoad: "ondemand",
    responsive: [
      {
        breakpoint: 640,
        settings: { arrows: false },
      },
    ],
  };

  return (
    <section aria-label="Featured promotions" className="overflow-hidden bg-white pb-6 pt-5 sm:pb-9 sm:pt-7">
      <div className="bms-page-width">
        <Slider {...settings}>
          {banners.map((banner, index) => (
            <div key={banner} className="px-0.5 sm:px-2">
              <button
                type="button"
                onClick={() => navigate("/movies")}
                aria-label={`Browse movies from promotion ${index + 1}`}
                className="group relative block w-full overflow-hidden rounded-2xl bg-gray-100 text-left shadow-[0_12px_35px_rgba(20,20,30,0.12)] sm:rounded-[24px]"
              >
                <img
                  src={banner}
                  alt=""
                  fetchPriority={index === 0 ? "high" : "auto"}
                  className="aspect-[2.4/1] max-h-[430px] w-full object-cover transition duration-700 group-hover:scale-[1.015] max-sm:aspect-[1.6/1]"
                />
                <span className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black/20 via-transparent to-transparent" />
              </button>
            </div>
          ))}
        </Slider>
      </div>
    </section>
  );
};

export default BannerSlider;
