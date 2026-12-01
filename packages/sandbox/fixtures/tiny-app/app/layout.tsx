import type { ReactNode } from "react";

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "Georgia, serif", margin: 0, background: "#f7f3ea" }}>
        <header style={{ padding: "1rem 1.5rem", borderBottom: "1px solid #d9d0c0" }}>
          <strong>Tiny App</strong>
          <nav style={{ display: "inline", marginLeft: "1rem" }}>
            <a href="/" style={{ marginRight: "0.75rem" }}>
              Home
            </a>
            <a href="/about" style={{ marginRight: "0.75rem" }}>
              About
            </a>
            <a href="/users/1">User</a>
          </nav>
        </header>
        <main style={{ padding: "1.5rem" }}>{children}</main>
      </body>
    </html>
  );
}
