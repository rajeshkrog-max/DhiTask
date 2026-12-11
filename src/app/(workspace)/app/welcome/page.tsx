/** `/app/welcome` — Dhi gets to know a new student before anything else. */
import { WelcomeChat } from "@/components/app/welcome";

export const metadata = { title: "Welcome" };

export default function WelcomePage() {
  return <WelcomeChat />;
}
