import { BrowserRouter, Route, Routes } from "react-router";
import { Layout } from "./components/Layout";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          {/* The dashboard page will go here. */}
          <Route index element={<h1 className="text-2xl font-bold text-slate-900">Admin dashboard</h1>} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
