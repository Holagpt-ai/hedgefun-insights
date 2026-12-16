import { Link } from "react-router-dom";
import { useHomepageCopy } from "./HomepageTabs";
export function FilingsCard() {
  const { copy } = useHomepageCopy();
  return <section className="hp-card hp-grow" aria-labelledby="hp-filings-title">
    <div className="hp-head"><h2 id="hp-filings-title">{copy.filingsTitle}</h2><Link to="/calendar">{copy.viewAll}</Link></div>
    <p className="hp-empty">{copy.filingsEmpty}</p>
  </section>;
}
