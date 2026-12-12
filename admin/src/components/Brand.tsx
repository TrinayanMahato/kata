import { Link } from "react-router";

/** The brand mark: red "K" tile, "Kata" and "Admin Console". */
export function Brand({ dark = false }: { dark?: boolean }) {
  return (
    <Link to="/" className="flex items-center gap-3">
      <span className="grid h-9 w-9 place-items-center rounded-lg bg-brand-600 text-base font-black text-white">K</span>
      <span className="leading-tight">
        <span className={`block text-base font-bold tracking-tight ${dark ? "text-white" : "text-slate-900"}`}>Kata</span>
        <span className={`block text-xs font-medium ${dark ? "text-slate-400" : "text-slate-500"}`}>Admin Console</span>
      </span>
    </Link>
  );
}
