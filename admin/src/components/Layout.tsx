import { Outlet } from "react-router";
import { Footer } from "./Footer";
import { Header } from "./Header";

/** The common frame of every admin page: header, page content, footer. */
export function Layout() {
  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6 lg:px-8">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
