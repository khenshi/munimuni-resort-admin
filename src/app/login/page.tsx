import Image from "next/image";
import { LoginForm } from "./login-form";

export const metadata = {
  title: "Login · Muni-Muni Beach Resort PMS",
  description: "Staff access login page for Muni-Muni Beach Resort PMS.",
};

export default function LoginPage() {
  return (
    <main
      className="relative min-h-screen overflow-hidden bg-[#17314d] text-white"
      style={{
        backgroundImage:
          "url(https://images.squarespace-cdn.com/content/v1/675fa9231ba5d05cbb28c56a/da212aae-f5a7-4d38-b8da-cf86dd9b8faa/2023-12-11+%281%29.jpg?format=1500w)",
        backgroundPosition: "center",
        backgroundRepeat: "no-repeat",
        backgroundSize: "cover",
      }}
    >
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(20,28,22,0.55),rgba(20,28,22,0.55))]" />
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-1 bg-[#1470af]"
      />
      <div
        aria-hidden="true"
        className="absolute -left-24 top-20 h-72 w-72 rounded-full bg-[#1470af]/20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="absolute -right-20 bottom-10 h-80 w-80 rounded-full bg-white/10 blur-3xl"
      />

      <div className="relative mx-auto flex min-h-screen w-full max-w-6xl items-center justify-center px-4 py-8 sm:px-6 lg:px-8">
        <section className="flex w-full max-w-[420px] flex-col items-center">
          <div className="mb-8 flex flex-col items-center text-center">
            <Image
              src="/logo.png"
              alt="Muni-Muni Resort"
              width={112}
              height={112}
              priority
              className="h-24 w-24 rounded-full border border-white/15 bg-white/90 object-cover shadow-[0_20px_45px_rgba(0,0,0,0.18)] sm:h-28 sm:w-28"
            />
            <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.34em] text-white/80">
              Staff Access
            </p>
          </div>

          <div className="w-full rounded-[18px] bg-[#1470af] px-6 py-8 shadow-[0_20px_50px_rgba(0,0,0,0.22)] ring-1 ring-white/10 sm:px-8 sm:py-9">
            <div className="mb-7">
              <h1 className="text-[1.1rem] font-semibold tracking-[-0.02em] text-white sm:text-[1.2rem]">
                Sign in to your account
              </h1>
            </div>

            <LoginForm />

            <p className="mt-4 text-center text-[11px] text-white/90">
              <span className="text-[#ffdad6]">*</span> Required fields
            </p>
          </div>

          <p className="mt-7 text-center font-mono text-[10px] uppercase tracking-[0.32em] text-white/75">
            Muni-Muni Resort · Staff Access Only · 2026
          </p>
        </section>
      </div>
    </main>
  );
}
