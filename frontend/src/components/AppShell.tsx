import Shell from "../pages/app/Shell";

// Pages that haven't been redesigned yet keep their old look, inside the new top bar.
export default function AppShell({ children }: { children: React.ReactNode }) {
  return <Shell legacy>{children}</Shell>;
}
