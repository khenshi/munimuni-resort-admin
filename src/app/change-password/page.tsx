import { Card } from "@/components/ui";
import { ChangePasswordForm } from "./change-password-form";

export const metadata = {
  title: "Change password · Muni-Muni Beach Resort PMS",
  description: "Required password change for Muni-Muni staff accounts.",
};

export default function ChangePasswordPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-10 text-foreground sm:px-6">
      <section
        className="w-full max-w-md"
        aria-labelledby="change-password-title"
      >
        <div className="mb-7 text-center">
          <p className="font-accent text-[11px] font-semibold tracking-[0.28em] text-primary uppercase">
            Account security
          </p>
          <h1
            id="change-password-title"
            className="mt-2 text-2xl font-bold tracking-[-0.03em]"
          >
            Change your password
          </h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Replace your temporary password before accessing the dashboard.
          </p>
        </div>

        <Card>
          <ChangePasswordForm />
        </Card>
      </section>
    </main>
  );
}
