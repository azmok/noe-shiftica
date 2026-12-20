import React from "react";
import Link from "next/link";
import { Twitter, Github, Linkedin, Mail } from "lucide-react";
import { BrandMark } from "@/plugins/brandGraphics/BrandMark";
import { HowToUseButton } from "@/plugins/siteNav/HowToUseButton";

interface FooterProps {
  variant?: "landing" | "blog";
}

export function Footer({ variant = "landing" }: FooterProps) {
  const currentYear = new Date().getFullYear();
  const isBlog = variant === "blog";

  return (
    <footer
      className={`w-full pt-16 pb-8 px-6 mt-0 md:mt-0 relative z-10 transition-colors duration-300 border-t ${isBlog
        ? "bg-background-void border-white/10 text-white/60"
        : "bg-background-void text-white border-white/10"
        }`}
    >
      <div className="container mx-auto max-w-7xl">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-24 gap-12 mb-16 px-4">
          <div className="lg:col-span-7 space-y-0">
            <Link href="/" className="inline-block mt-[-10px] ml-[-23px] text-xs rounded-full px-5 pt-[10px] pb-[15px] leading-none text-[2rem] font-bold tracking-tighter align-middle opacity-90">
              <span className="inline-flex items-center gap-3">
                <BrandMark size={32} variant="small" radius={6} />
                Noe Shiftica
              </span>
            </Link>
            <div
              className={`text-[8px] max-w-xs font-light ${isBlog ? "text-slate-500" : "text-white/40"
                }`}
            >
              <p className="leading-4 text-[0.8rem] font-medium tracking-tighter opacity-90">Design the Shift.</p>

              <p className="leading-4">最新技術と本質の追求で、ビジネスの世界観を転換します。</p>
            </div>
          </div>

          <div className="lg:col-span-5">
            <h3
              className={`text-[1.25rem] font-bold uppercase tracking-widest mb-2 ${isBlog ? "text-slate-400" : "text-white/30"
                }`}
            >
              Navigation
            </h3>
            <ul className="space-y-1.5 pl-1">
              {[
                { name: "About", href: "/about" },
                { name: "Services", href: "/services" },
                { name: "Pricing", href: "/#pricing" },
                { name: "Blog", href: "/blog" },
              ].map((link) => (
                <li key={link.name}>
                  <Link
                    href={link.href}
                    className={`text-[12px] leading-[16px] transition-colors font-light rounded-full inline-block -ml-3 px-[13px] py-[5px] ${isBlog
                      ? "text-white/60 hover:text-(--color-neu-primary)"
                      : "text-white/60 hover:text-white"
                      }`}
                  >
                    {link.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-5">
            <h3
              className={`text-[1.25rem] font-bold uppercase tracking-widest mb-2 ${isBlog ? "text-slate-400" : "text-white/30"
                }`}
            >
              Support
            </h3>
            <ul className="space-y-1 pl-1">
              {[
                { name: "Privacy Policy", href: "/privacy" },
                { name: "特定商取引法に基づく表記", href: "/tokusho" },
                { name: "Terms of Service", href: "/terms" },
              ].map((link) => (
                <li key={link.name}>
                  <Link
                    href={link.href}
                    className={`text-[12px] leading-[16px] transition-colors font-light rounded-full inline-block -ml-3 px-[13px] py-[5px] ${isBlog
                      ? "text-white/60 hover:text-(--color-neu-primary)"
                      : "text-white/60 hover:text-white"
                      }`}
                  >
                    {link.name}
                  </Link>
                </li>
              ))}
              {/* Shows the first-visit guide for the hidden menu again (Azuma 2026-12-20). */}
              <li>
                <HowToUseButton
                  className={`text-[12px] leading-[16px] transition-colors font-light rounded-full inline-block -ml-3 px-[13px] py-[5px] cursor-pointer bg-transparent border-0 ${isBlog
                    ? "text-white/60 hover:text-(--color-neu-primary)"
                    : "text-white/60 hover:text-white"
                    }`}
                />
              </li>
            </ul>
          </div>

          <div className="lg:col-span-7 sm:col-span-2">
            <h3
              className={`text-[1.25rem] font-bold uppercase tracking-widest mb-2 ${isBlog ? "text-slate-400" : "text-white/30"
                }`}
            >
              Stay Connected
            </h3>
            <div className="flex flex-wrap gap-4 mb-6 pl-1">
              {[
                { name: "X", icon: Twitter, href: "https://x.com/noeShiftica" },
                { name: "GitHub", icon: Github, href: "https://github.com/azmok" },
                { name: "LinkedIn", icon: Linkedin, href: "https://www.linkedin.com/in/azuma-okumura-66184913a/" },
                { name: "Mail", icon: Mail, href: "mailto:info@noeshiftica.com" },
              ].map((social) => (
                <a
                  key={social.name}
                  href={social.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`size-10 rounded-full flex items-center justify-center transition-all border border-white/10 ${isBlog
                    ? "bg-[#E2FF3D]/10 text-[#E2FF3D] hover:bg-[#E2FF3D] hover:text-black hover:scale-110 shadow-lg"
                    : "bg-[#E2FF3D]/10 text-[#E2FF3D] hover:bg-[#E2FF3D] hover:text-black hover:scale-110 shadow-lg"
                    }`}
                >
                  <social.icon size={18} />
                </a>
              ))}
            </div>

          </div>
        </div>

        <div
          className={`pt-8 border-t flex flex-col md:flex-row items-center justify-between gap-6 px-4 ${isBlog ? "border-slate-100" : "border-white/5"
            }`}
        >
          <div className="flex flex-col md:flex-row items-center gap-2 md:gap-6 order-2 md:order-1">
            <p className={`text-[11px] tracking-wider font-light ${isBlog ? "text-slate-400" : "text-white/30"}`}>
              &copy; {currentYear} Noe Shiftica
            </p>
          </div>
        </div>
      </div>
    </footer >
  );
}
