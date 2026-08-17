import { redirect } from "next/navigation";
import { isLoggedIn } from "@/lib/auth";

export default function Home() {
  redirect(isLoggedIn() ? "/dashboard" : "/login");
}
