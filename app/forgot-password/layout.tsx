
import Link from "next/link";
import { LayoutGrid } from "lucide-react";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-paper px-6 py-12">
      {/* Logo */}
      <Link
        href="/landing"
        className="flex items-center gap-2.5 mb-10"
      >
        <div className="w-9 h-9 rounded-[10px] icon-gradient flex items-center justify-center">
          <LayoutGrid
            className="w-4.5 h-4.5 text-white"
            strokeWidth={2.25}
          />
        </div>

        <span className="font-display font-bold text-[15px] text-ink">
          HR Portal Suite
        </span>
      </Link>

      {/* Forgot Password Form */}
      <div className="w-full max-w-[380px]">
        {children}
      </div>

      {/* Footer */}
      <p className="mt-10 text-[11px] text-inkSoft/70 text-center">
        HR Portal Suite · AI Recruitment Platform
      </p>
    </div>
  );
}




