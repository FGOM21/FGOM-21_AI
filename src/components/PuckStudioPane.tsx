import React, { useState } from "react";
import { Puck, type Config, type Data } from "@puckeditor/core";
import "@puckeditor/core/puck.css";

// Ensure browser-safe process shim for any dependency reading process.env
if (typeof window !== "undefined" && !(window as any).process) {
  (window as any).process = { env: { NODE_ENV: "production" } };
}

const puckConfig: Config = {
  components: {
    Hero: {
      fields: {
        title: { type: "text", label: "Title" },
        subtitle: { type: "textarea", label: "Subtitle" },
        ctaText: { type: "text", label: "Button Text" },
        align: {
          type: "radio",
          label: "Alignment",
          options: [
            { label: "Center", value: "center" },
            { label: "Right", value: "right" },
            { label: "Left", value: "left" },
          ],
        },
      },
      defaultProps: {
        title: "Build Modern Interfaces with FGOM21 AI",
        subtitle: "Drag, customize, and publish responsive UI components visually in real time.",
        ctaText: "Get Started Free",
        align: "center",
      },
      render: ({ title, subtitle, ctaText, align }) => (
        <section
          style={{
            padding: "64px 24px",
            textAlign: align as "center" | "right" | "left",
            background: "#090b10",
            color: "#f8fafc",
            fontFamily: "Cairo, system-ui, sans-serif",
          }}
        >
          <div style={{ maxWidth: 820, margin: "0 auto" }}>
            <h1 style={{ fontSize: 40, fontWeight: 900, marginBottom: 16, lineHeight: 1.25 }}>
              {title}
            </h1>
            <p style={{ fontSize: 16, color: "#94a3b8", marginBottom: 28, lineHeight: 1.7 }}>
              {subtitle}
            </p>
            {ctaText && (
              <a
                href="#"
                style={{
                  display: "inline-block",
                  padding: "12px 26px",
                  borderRadius: 12,
                  background: "#10b981",
                  color: "#04120d",
                  fontWeight: 800,
                  fontSize: 14,
                  textDecoration: "none",
                }}
              >
                {ctaText}
              </a>
            )}
          </div>
        </section>
      ),
    },
    FeatureCard: {
      fields: {
        heading: { type: "text", label: "Heading" },
        description: { type: "textarea", label: "Description" },
        accent: { type: "text", label: "Accent Color (Hex)" },
      },
      defaultProps: {
        heading: "Lightning Fast Performance",
        description: "Engineered with clean semantic markup and responsive design tokens.",
        accent: "#10b981",
      },
      render: ({ heading, description, accent }) => (
        <div
          style={{
            padding: 24,
            margin: "12px auto",
            maxWidth: 420,
            borderRadius: 16,
            background: "#121620",
            border: `1px solid ${accent || "#10b981"}44`,
            color: "#f8fafc",
            fontFamily: "Cairo, system-ui, sans-serif",
          }}
        >
          <h3 style={{ margin: "0 0 8px", fontSize: 18, fontWeight: 800, color: accent || "#10b981" }}>
            {heading}
          </h3>
          <p style={{ margin: 0, fontSize: 14, color: "#cbd5e1", lineHeight: 1.7 }}>
            {description}
          </p>
        </div>
      ),
    },
    HeadingBlock: {
      fields: {
        text: { type: "text", label: "Heading Text" },
        size: {
          type: "select",
          label: "Size",
          options: [
            { label: "Large (36px)", value: "36px" },
            { label: "Medium (26px)", value: "26px" },
            { label: "Small (20px)", value: "20px" },
          ],
        },
      },
      defaultProps: { text: "Section Heading", size: "26px" },
      render: ({ text, size }) => (
        <div style={{ padding: "16px 24px", fontFamily: "Cairo, system-ui, sans-serif" }}>
          <h2 style={{ margin: 0, fontSize: size, fontWeight: 800 }}>{text}</h2>
        </div>
      ),
    },
    ButtonBlock: {
      fields: {
        label: { type: "text", label: "Label" },
        bg: { type: "text", label: "Background Color" },
      },
      defaultProps: { label: "Primary Action", bg: "#10b981" },
      render: ({ label, bg }) => (
        <div style={{ padding: "12px 24px" }}>
          <button
            type="button"
            style={{
              padding: "12px 24px",
              borderRadius: 12,
              border: 0,
              background: bg || "#10b981",
              color: "#04120d",
              fontWeight: 800,
              fontSize: 14,
              cursor: "pointer",
            }}
          >
            {label}
          </button>
        </div>
      ),
    },
  },
};

const initialPuckData: Data = {
  content: [],
  root: { props: { title: "FGOM21 UI/UX Page" } },
};

export const PuckStudioPane: React.FC<{ reloadKey: number; isEn: boolean }> = ({
  reloadKey,
  isEn,
}) => {
  const [puckData, setPuckData] = useState<Data>(initialPuckData);

  return (
    <div id="puck-official-host" className="flex-1 w-full h-full min-h-0 overflow-hidden bg-white">
      <Puck
        key={reloadKey}
        config={puckConfig}
        data={puckData}
        onChange={(next) => setPuckData(next)}
        onPublish={(published) => {
          const json = JSON.stringify(published, null, 2);
          navigator.clipboard?.writeText(json).catch(() => {});
          alert(
            isEn
              ? "Design JSON copied to clipboard!"
              : "تم نسخ كود التصميم (JSON) إلى الحافظة بنجاح!"
          );
        }}
      />
    </div>
  );
};
