import BannerSlider from "../components/shared/BannerSlider";
import Recommended from "../components/Recommended";
import LiveEvents from "../components/LiveEvents";

const Home = () => {
  return (
    <main className="min-h-screen">
      <BannerSlider />
      <Recommended />
      <LiveEvents />
    </main>
  );
};

export default Home;