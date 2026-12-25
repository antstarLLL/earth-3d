import type { AnnualTravelReview, TravelSummary } from "@/utils/travelReview";
import AtlasIcon from "./AtlasIcon";

export function TravelMetrics({ summary, annual = false }: { summary: TravelSummary; annual?: boolean }) {
  const metrics = [
    { label: "省级地区", value: summary.visitCount },
    { label: "城市", value: summary.cityCount },
    { label: annual ? "有日期照片" : "档案照片", value: summary.photoCount },
  ];
  return <dl className="travel-metrics">
    {metrics.map(({ label, value }) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
  </dl>;
}

type Props = {
  reviews: AnnualTravelReview[];
  review: AnnualTravelReview | undefined;
  onChangeYear: (year: string) => void;
  onVisit: (province: string) => void;
};

export default function TravelReview({ reviews, review, onChangeYear, onVisit }: Props) {
  if (!review) return <p className="travel-journal-empty">添加带日期的照片后，可在这里查看年度回顾。</p>;

  const maximum = Math.max(1, ...review.monthlyProvinceCounts);
  const chartLabel = review.monthlyProvinceCounts.flatMap((count, index) => count ? [`${index + 1} 月 ${count} 个`] : []).join("，");
  return <>
    <section className="travel-review-summary">
      <div className="travel-review-year">
        <select aria-label="回顾年份" value={review.year} onChange={event => onChangeYear(event.target.value)}>
          {reviews.map(({ year }) => <option key={year} value={year}>{year} 年</option>)}
        </select>
        <AtlasIcon name="next" />
      </div>
      <TravelMetrics summary={review.summary} annual />
      <figure className="travel-review-chart" key={review.year}>
        <figcaption>每月有足迹的省级地区</figcaption>
        <div className="travel-review-bars" role="img" aria-label={chartLabel}>
          {review.monthlyProvinceCounts.map((count, index) => <div key={index} data-active={count > 0} aria-hidden="true">
            <span className="travel-review-track"><span style={{ height: `${count / maximum * 100}%` }} /></span>
            <span>{index + 1}</span>
          </div>)}
        </div>
      </figure>
    </section>
    <section className="travel-review-route" aria-label="年度到访记录">
      <h3>到访记录</h3>
      <ol>
        {review.stops.map(({ provinceName, months, cityCount }) => <li key={provinceName}>
          <button type="button" onClick={() => onVisit(provinceName)}>
            <span className="travel-review-route-dot" aria-hidden="true" />
            <span><strong>{provinceName}</strong><small>{months.join("、")} 月{cityCount ? ` · ${cityCount} 座城市` : ""}</small></span>
            <AtlasIcon name="next" />
          </button>
        </li>)}
      </ol>
    </section>
  </>;
}
