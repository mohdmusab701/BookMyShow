import { Component } from "react";
import { Link } from "react-router-dom";

class ErrorBoundary extends Component {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, errorInfo) {
    console.error("Frontend rendering error", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="bms-page-width flex min-h-[50vh] flex-col items-center justify-center py-16 text-center">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[var(--bms-primary)]">Something went wrong</p>
          <h1 className="mt-3 text-2xl font-extrabold text-gray-900">We couldn’t display this page</h1>
          <p className="mt-2 max-w-md text-sm leading-6 text-gray-500">Try reloading the page. If this happened during payment, check your booking history before starting another payment.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button type="button" onClick={() => window.location.reload()} className="bms-button-primary">Reload page</button>
            <Link to="/" className="bms-button-secondary no-underline">Go to home</Link>
          </div>
        </main>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
