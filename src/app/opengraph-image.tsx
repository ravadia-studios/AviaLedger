import { ImageResponse } from "next/og";

export const runtime = "nodejs";
export const alt =
  "AviaLedger — Live Flight Fare History & Price Drop Alerts";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          backgroundColor: "#0D0A08",
          backgroundImage:
            "radial-gradient(circle at 82% 24%, rgba(212, 174, 106, 0.22), transparent 46%), radial-gradient(circle at 18% 85%, rgba(230, 201, 153, 0.10), transparent 45%)",
          color: "#F6F1E9",
          fontFamily: "sans-serif",
          border: "1px solid rgba(232, 214, 179, 0.14)",
        }}
      >
        {/* Top Brand Lockup */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            width: "100%",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
            <div
              style={{
                width: "56px",
                height: "56px",
                borderRadius: "14px",
                backgroundColor: "#16110D",
                border: "1px solid rgba(232, 214, 179, 0.22)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {/* Pure-white Split-Wing Ledger "A" geometric mark */}
              <svg
                width="34"
                height="34"
                viewBox="0 0 64 64"
                fill="none"
              >
                <path
                  d="M32 8L10 54H20L32 27L44 54H54L32 8Z"
                  fill="#F6F1E9"
                />
                <path
                  d="M21 43H43L40 49H24L21 43Z"
                  fill="#E6C999"
                />
              </svg>
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <div
                style={{
                  fontSize: "20px",
                  fontWeight: 700,
                  letterSpacing: "0.14em",
                  color: "#E6C999",
                }}
              >
                AVIALEDGER · BY RAVADIA STUDIOS
              </div>
              <div
                style={{
                  fontSize: "14px",
                  color: "#A89C8E",
                  marginTop: "4px",
                  letterSpacing: "0.06em",
                }}
              >
                FIRST CLASS FARE INTELLIGENCE
              </div>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              padding: "8px 18px",
              borderRadius: "999px",
              border: "1px solid rgba(52, 211, 153, 0.30)",
              backgroundColor: "rgba(52, 211, 153, 0.10)",
              color: "#34D399",
              fontSize: "15px",
              fontWeight: 600,
            }}
          >
            <div
              style={{
                width: "8px",
                height: "8px",
                borderRadius: "999px",
                backgroundColor: "#34D399",
              }}
            />
            LIVE TRACKING
          </div>
        </div>

        {/* Center Headline */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            maxWidth: "960px",
          }}
        >
          <div
            style={{
              fontFamily: "serif",
              fontSize: "76px",
              fontWeight: 700,
              lineHeight: 1.04,
              color: "#F6F1E9",
              letterSpacing: "-0.02em",
            }}
          >
            Track Flight Fares.
          </div>
          <div
            style={{
              fontFamily: "serif",
              fontSize: "76px",
              fontWeight: 700,
              lineHeight: 1.06,
              color: "#E6C999",
              letterSpacing: "-0.02em",
            }}
          >
            Catch Every Drop.
          </div>
          <div
            style={{
              fontSize: "24px",
              color: "#A89C8E",
              marginTop: "24px",
              lineHeight: 1.4,
              maxWidth: "820px",
            }}
          >
            Live step-chart price history, global corridor tracking, and
            instant email drop alerts.
          </div>
        </div>

        {/* Bottom Pill Strip */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            width: "100%",
            paddingTop: "24px",
            borderTop: "1px solid rgba(232, 214, 179, 0.12)",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "12px",
              fontSize: "17px",
              color: "#D8CFC2",
            }}
          >
            <div
              style={{
                padding: "8px 16px",
                borderRadius: "999px",
                backgroundColor: "#15100C",
                border: "1px solid rgba(232, 214, 179, 0.16)",
              }}
            >
              Global Corridors
            </div>
            <div
              style={{
                padding: "8px 16px",
                borderRadius: "999px",
                backgroundColor: "#15100C",
                border: "1px solid rgba(232, 214, 179, 0.16)",
              }}
            >
              Multi-Currency
            </div>
            <div
              style={{
                padding: "8px 16px",
                borderRadius: "999px",
                backgroundColor: "#15100C",
                border: "1px solid rgba(232, 214, 179, 0.16)",
              }}
            >
              Double Opt-In Alerts
            </div>
          </div>

          <div
            style={{
              fontSize: "19px",
              fontWeight: 600,
              color: "#E6C999",
              letterSpacing: "0.02em",
            }}
          >
            avialedger.vercel.app
          </div>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
