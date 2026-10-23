import Image from "next/image";
import { Card } from "@/components/ui";
import { PasswordRecoveryForm } from "./password-recovery-form";

export const metadata = {
  title: "Reset password · Muni-Muni Beach Resort PMS",
  description: "Recover a Muni-Muni staff account password.",
};

export default function ForgotPasswordPage() {
  return (
    <main
      className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background bg-cover bg-center bg-no-repeat px-4 py-10 text-foreground sm:px-6"
      style={{
        backgroundImage:
          "url('https://images.squarespace-cdn.com/content/v1/675fa9231ba5d05cbb28c56a/da212aae-f5a7-4d38-b8da-cf86dd9b8faa/2023-12-11+%281%29.jpg?format=1500w'), url('/images/accommodation-placeholder.svg')",
      }}
    >
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-image-overlay/55"
      />

      <section
        className="relative w-full max-w-md"
        aria-labelledby="forgot-password-title"
      >
        <div className="mb-7 flex flex-col items-center text-center">
          <Image
            src="/logo.png"
            alt="Muni-Muni Beach Resort"
            width={96}
            height={96}
            priority
            className="h-22 w-22 rounded-full border border-border bg-surface object-cover shadow-sm"
          />
          <p className="mt-4 font-accent text-[11px] font-semibold tracking-[0.28em] text-primary-foreground uppercase">
            Staff access
          </p>
          <h1
            id="forgot-password-title"
            className="mt-2 text-2xl font-bold tracking-[-0.03em] text-primary-foreground"
          >
            Reset your password
          </h1>
          <p className="mt-2 max-w-sm text-sm leading-6 text-primary-foreground/80">
            Use the email connected to your staff account to request a recovery
            code.
          </p>
        </div>

        <Card
          tone="transparent"
          className="border-primary/60 bg-primary/70 shadow-lg backdrop-blur-sm"
        >
          <PasswordRecoveryForm />
        </Card>

        <p className="mt-6 text-center font-accent text-[11px] font-medium tracking-[0.2em] text-primary-foreground/75 uppercase">
          Muni-Muni Beach Resort · Staff only
        </p>
      </section>
    </main>
  );
}
