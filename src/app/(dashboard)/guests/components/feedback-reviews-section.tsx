"use client";

import { Table, Card, ActionBtn, StatCard } from "@/components/ui";
import { feedbackList } from "../data";
import { StarRating } from "./star-rating";

export function FeedbackReviewsSection() {
  return (
    <>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(5, 1fr)",
          gap: 14,
          marginBottom: 24,
        }}
      >
        {["5 Stars", "4 Stars", "3 Stars", "2 Stars", "1 Star"].map((s, i) => (
          <StatCard
            key={s}
            label={s}
            value={[42, 18, 8, 3, 1][i].toString()}
            sub={["75%", "32%", "14%", "5%", "2%"][i]}
          />
        ))}
      </div>
      <Card title="Guest Feedback">
        <Table
          headers={[
            "Guest",
            "Booking ID",
            "Rating",
            "Comments",
            "Date",
            "Actions",
          ]}
          rows={feedbackList.map((f) => [
            f.guest,
            <span style={{ fontFamily: "var(--font-mono)", fontSize: 12 }}>
              {f.bookingId}
            </span>,
            <StarRating n={f.rating} />,
            <span
              style={{
                fontSize: 12,
                color: "#3d3d3d",
                maxWidth: 300,
                display: "block",
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {f.comments}
            </span>,
            f.date,
            <div style={{ display: "flex", gap: 8 }}>
              <ActionBtn label="View" />
              <ActionBtn label="Reply" color="#737373" />
            </div>,
          ])}
        />
      </Card>
    </>
  );
}
