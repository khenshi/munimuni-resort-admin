interface TopbarProps {
  todayLabel: string;
}

export function Topbar({ todayLabel }: TopbarProps) {
  return (
    <header
      style={{
        background: "#ffffff",
        borderBottom: "1px solid #e5e5e5",
        padding: "0 28px",
        height: 52,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        flexShrink: 0,
        gap: 16,
      }}
    >
      <p
        style={{
          margin: 0,
          fontSize: 13,
          color: "#737373",
          fontWeight: 500,
        }}
      >
        {todayLabel}
        <span style={{ margin: "0 8px", color: "#d4d4d4" }}>·</span>
        Aundanao, Samal Island
      </p>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 12,
          flexShrink: 0,
        }}
      >
        <button
          type="button"
          aria-label="Notifications"
          style={{
            background: "#f5f5f5",
            border: "1px solid #e5e5e5",
            borderRadius: 10,
            cursor: "pointer",
            position: "relative",
            color: "#3d3d3d",
            padding: 0,
            width: 36,
            height: 36,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <svg
            width="17"
            height="17"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
            viewBox="0 0 24 24"
          >
            <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />

            <path d="M13.73 21a2 2 0 0 1-3.46 0" />
          </svg>
          <span
            style={{
              position: "absolute",
              top: 7,
              right: 8,
              width: 7,
              height: 7,
              borderRadius: "50%",
              background: "#1470af",
              border: "1.5px solid #ffffff",
            }}
          />
        </button>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 9,
            padding: "3px 10px 3px 3px",
            borderRadius: 999,
            border: "1px solid #e5e5e5",
            background: "#ffffff",
          }}
        >
          <div
            style={{
              width: 28,
              height: 28,
              borderRadius: "50%",
              background: "#0a0a0a",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 11,
              fontWeight: 700,
              color: "#fff",
            }}
          >
            AD
          </div>
          <span style={{ fontSize: 13, color: "#0a0a0a", fontWeight: 600 }}>
            Admin
          </span>
        </div>
      </div>
    </header>
  );
}
