import type { Config } from "tailwindcss";

/**
 * Cores do app vêm de variáveis CSS (claro e escuro em globals.css). Com "var(--x)" puro o Tailwind
 * não gera as classes com opacidade (bg-app-bg-dark/30, border-app-border/70...), e o modo escuro
 * caía no bg-white da classe vizinha: caixas brancas com texto branco (#3037). O color-mix aplica a
 * opacidade sobre a variável e vale para qualquer formato de cor (hex ou rgba).
 */
const appColor = (name: string) =>
  `color-mix(in srgb, var(--${name}) calc(<alpha-value> * 100%), transparent)`;

const config: Config = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/features/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          "var(--font-sans)",
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          "BlinkMacSystemFont",
          "'Segoe UI'",
          "Roboto",
          "'Helvetica Neue'",
          "Arial",
          "sans-serif",
        ],
        mono: [
          "var(--font-mono)",
          "ui-monospace",
          "SFMono-Regular",
          "Menlo",
          "Monaco",
          "Consolas",
          "'Liberation Mono'",
          "'Courier New'",
          "monospace",
        ],
      },
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        "app-primary": appColor("app-primary"),
        "app-primary-hover": appColor("app-primary-hover"),
        "app-bg": appColor("app-bg"),
        "app-bg-dark": appColor("app-bg-dark"),
        "app-bg-secondary": appColor("app-bg-secondary"),
        "app-bg-tertiary": appColor("app-bg-tertiary"),
        "app-hover": appColor("app-hover"),
        "app-hover-strong": appColor("app-hover-strong"),
        "app-surface-muted": appColor("app-surface-muted"),
        "app-card": appColor("app-card"),
        "app-card-dark": appColor("app-card-dark"),
        "app-text-primary": appColor("app-text-primary"),
        "app-text-secondary": appColor("app-text-secondary"),
        "app-text-muted": appColor("app-text-muted"),
        "app-border": appColor("app-border"),
        "app-border-dark": appColor("app-border-dark"),
        "app-border-darkStrong": appColor("app-border-darkStrong"),
        "app-table-header": appColor("app-table-header"),
        "app-table-header-dark": appColor("app-table-header-dark"),
        "app-info-bg": appColor("app-info-bg"),
        "app-info-text": appColor("app-info-text"),
        "app-success-bg": appColor("app-success-bg"),
        "app-success-text": appColor("app-success-text"),
        "app-warning-bg": appColor("app-warning-bg"),
        "app-warning-text": appColor("app-warning-text"),
        "app-danger-bg": appColor("app-danger-bg"),
        "app-danger-text": appColor("app-danger-text"),
        "app-danger-border": appColor("app-danger-border"),
        "app-neutral-bg": appColor("app-neutral-bg"),
        "app-neutral-text": appColor("app-neutral-text"),
      },
      // Texto com a cor da marca usa uma variável própria: no escuro o azul da marca (#0039A6)
      // some sobre o fundo escuro (#3037); --app-primary-text fica mais claro só no texto.
      textColor: {
        "app-primary": appColor("app-primary-text"),
      },
      borderRadius: {
        integrallys: "10px",
        "integrallys-lg": "14px",
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
      keyframes: {
        "accordion-down": {
          from: { height: "0" },
          to: { height: "var(--radix-accordion-content-height)" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)" },
          to: { height: "0" },
        },
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
      },
    },
  },
  plugins: [],
};

export default config;
