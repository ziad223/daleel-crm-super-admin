import { redirect } from "next/navigation";

export default function RetiredSettingsRedirectPage() {
  redirect("/dashboard/security");
}
