import { Table, Card, ActionBtn, StatCard } from "@/components/ui";
import { feedbackList } from "../data";
import { StarRating } from "./star-rating";

export function FeedbackReviewsSection() {
  return (
    <>
      <div className="grid [grid-template-columns:repeat(5,_1fr)] [gap:14px] [margin-bottom:24px]">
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
            <span className="font-mono [font-size:12px]">{f.bookingId}</span>,
            <StarRating n={f.rating} />,
            <span className="[font-size:12px] text-foreground-soft [max-width:300px] block overflow-hidden [text-overflow:ellipsis] whitespace-nowrap">
              {f.comments}
            </span>,
            f.date,
            <div className="flex [gap:8px]">
              <ActionBtn label="View" />
              <ActionBtn label="Reply" tone="muted" />
            </div>,
          ])}
        />
      </Card>
    </>
  );
}
