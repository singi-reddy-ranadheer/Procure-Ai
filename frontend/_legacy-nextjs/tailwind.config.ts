import type { Config } from "tailwindcss";
export default { content: ["./app/**/*.{ts,tsx}"], theme: { extend: { colors: { ink: "#12212b", paper: "#f5f4ef", signal: "#e36b3d", moss: "#53705f" }, fontFamily: { sans: ["Arial", "sans-serif"], display: ["Georgia", "serif"] } } }, plugins: [] } satisfies Config;
