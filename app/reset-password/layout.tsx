


import Link from "next/link";
import { LayoutGrid } from "lucide-react";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex bg-paper">
      {/* Left: form */}
      <div className="flex-1 flex flex-col items-center justify-center px-6 py-12">
        <Link href="/landing" className="flex items-center gap-2.5 mb-10">
          <div className="w-9 h-9 rounded-[10px] icon-gradient flex items-center justify-center">
            <LayoutGrid className="w-4.5 h-4.5 text-white" strokeWidth={2.25} />
          </div>
          <span className="font-display font-bold text-[15px] text-ink">HR Portal Suite</span>
        </Link>
        <div className="w-full max-w-[380px]">{children}</div>
      </div>

      {/* Right: gradient illustration panel */}
      <div
        className="hidden lg:flex flex-1 items-center justify-center relative overflow-hidden"
        style={{ background: "linear-gradient(135deg, #7C7AFF 0%, #635BFF 55%, #4F46E5 100%)" }}
      >
        <div className="absolute inset-0 opacity-20" style={{ backgroundImage: "radial-gradient(circle at 20% 20%, white 0, transparent 40%), radial-gradient(circle at 80% 70%, white 0, transparent 40%)" }} />
        <div className="relative z-10 max-w-[380px] px-8 text-white">
          <h2 className="text-[26px] font-bold leading-tight mb-3">Hiring, powered by AI.</h2>
          <p className="text-[14px] text-white/85 leading-relaxed">
            Screen candidates, track applications, and make faster hiring decisions — all from one clean dashboard.
          </p>
        </div>
      </div>
    </div>
  );
}