import { OsShell } from "@/components/os/os-shell";

export default function OsLayout({ children }: LayoutProps<"/">) {
  return <OsShell>{children}</OsShell>;
}
