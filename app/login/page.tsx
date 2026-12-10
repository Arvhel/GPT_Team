import { redirect } from "next/navigation";

type LoginPageProps = {
  searchParams: Promise<{
    auth?: string;
    error?: string;
    message?: string;
  }>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const query = new URLSearchParams({
    auth: params.auth === "signup" ? "signup" : "login",
  });

  if (params.error) query.set("error", params.error);
  if (params.message) query.set("message", params.message);

  redirect(`/?${query.toString()}`);
}
