import { cookies } from "next/headers";

const SESSION_COOKIE = "ig_dashboard_session";

export function isLoggedIn(): boolean {
  const cookieStore = cookies();
  const session = cookieStore.get(SESSION_COOKIE);
  return session?.value === process.env.ADMIN_SECRET;
}

export function checkPassword(password: string): boolean {
  return password === process.env.ADMIN_PASSWORD;
}

export { SESSION_COOKIE };
