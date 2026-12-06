import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { login } from "@/app/actions";
import { LoginForm } from "@/components/forms";
import { BrandMark } from "@/components/ui";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/session";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage(props: PageProps<"/login">) {
  const store = await cookies();
  if (verifySessionToken(store.get(SESSION_COOKIE)?.value)) redirect("/");
  const { next } = await props.searchParams;
  const target = typeof next === "string" && next.startsWith("/") && !next.startsWith("//") ? next : "/";

  return (
    <main className="signin">
      <div className="signin-card">
        <span className="brand">
          <BrandMark />
          <span>
            <span className="brand-name">muxbook</span>
            <span className="brand-sub">Operations</span>
          </span>
        </span>
        <section className="panel">
          <div className="panel-body">
            <h1>Sign in</h1>
            <p className="soft" style={{ marginTop: 0 }}>
              This console signs payouts from the omnibus account. Access is limited to operations staff.
            </p>
            <LoginForm action={login} next={target} />
          </div>
        </section>
      </div>
    </main>
  );
}
