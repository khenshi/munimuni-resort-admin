import { Table, Card, MetricCard, Button } from "@/components/ui";
import { feedbackList } from "../data";
import { StarRating } from "./star-rating";

export function FeedbackReviewsSection() {
  return (
    <>
      <div className="grid grid-cols-5 gap-3.5 mb-6">
        {["5 Stars", "4 Stars", "3 Stars", "2 Stars", "1 Star"].map((s, i) => (
          <MetricCard
            key={s}
            label={s}
            value={[42, 18, 8, 3, 1][i].toString()}
            description={["75%", "32%", "14%", "5%", "2%"][i]}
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
            <span className="font-mono text-xs">{f.bookingId}</span>,
            <StarRating n={f.rating} />,
            <span className="text-xs text-foreground-soft max-w-[300px] block overflow-hidden text-ellipsis whitespace-nowrap">
              {f.comments}
            </span>,
            f.date,
            <div className="flex gap-2">
              <Button variant="link">View</Button>
              <Button variant="link" className="text-muted-foreground">
                Reply
              </Button>
            </div>,
          ])}
        />
      </Card>
    </>
  );
}
