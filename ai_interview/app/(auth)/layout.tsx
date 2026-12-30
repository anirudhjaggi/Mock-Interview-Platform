import { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

const AuthLayout = ({ children }: { children: ReactNode }) => {
  return (
    <div className="min-h-screen w-full bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-slate-900 via-slate-950 to-black text-slate-100 flex items-center justify-center p-4 relative overflow-hidden">
      {/* Ambient glow effect */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[520px] h-[360px] bg-indigo-600/15 rounded-full blur-[130px] pointer-events-none" />

      {/* Floating Home Link */}
      <Link
        href="/"
        className="fixed top-5 left-5 z-50 inline-flex items-center gap-2 rounded-xl border border-white/10 bg-black/50 px-4 py-2.5 text-sm font-medium text-slate-300 backdrop-blur-md shadow-lg hover:bg-white/10 hover:text-white transition-all duration-200 group cursor-pointer"
      >
        <ArrowLeft size={16} className="transition-transform duration-200 group-hover:-translate-x-0.5" />
        Home
      </Link>

      <div className="relative z-10 w-full max-w-md mx-auto py-10">
        {children}
      </div>
    </div>
  );
};

export default AuthLayout;
