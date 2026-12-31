import { Link } from "react-router-dom";
import { formatDistanceToNow } from "date-fns";
import { es as esLocale } from "date-fns/locale";
import { useMarketNewsV21 } from "@/components/home/v21/MarketNewsV21";
import { useHomepageCopy } from "@/components/home/v21/HomepageTabs";
import { useHomepageIntelligence } from "@/components/home/v21/HomepageIntelligenceContext";
import { homepageQuestion } from "@/lib/homepage/homepage-intelligence";
import { cn } from "@/lib/utils";
import { MobileEmpty, MobileLoading, MobileSection, MobileSectionLink } from "../primitives";

export function MobileNews() {
  const { lang, copy } = useHomepageCopy();
  const es = lang === "es";
  const { availability, explain } = useHomepageIntelligence();
  const news = useMarketNewsV21();
  const stories = news.data?.slice(0, 5) ?? [];
  const age = (value: string | null) => value ? formatDistanceToNow(new Date(value), { addSuffix: true, locale: es ? esLocale : undefined }) : null;

  return (
    <MobileSection id="m-news" title={copy.newsTitle} action={<MobileSectionLink to="/news">{es ? "Ver todas" : "View all"}</MobileSectionLink>}>
      {news.isLoading ? <MobileLoading rows={4} label={copy.loadingData} />
        : news.isError ? <MobileEmpty>{copy.newsUnavailable}</MobileEmpty>
        : !stories.length ? <MobileEmpty>{copy.newsEmpty}</MobileEmpty>
        : (
          <ul className="m-rows">
            {stories.map((story, index) => {
              const featured = index === 0;
              return (
                <li key={story.id} className={cn("m-story", featured && "m-story-featured")}>
                  {featured && story.image_url && (
                    <img className="m-thumb" src={story.image_url} alt="" loading="lazy" onError={(e) => { e.currentTarget.style.display = "none"; }} />
                  )}
                  <p className="m-story-source">
                    {story.publisher_favicon && <img src={story.publisher_favicon} alt="" loading="lazy" onError={(e) => { e.currentTarget.style.display = "none"; }} />}
                    <span>{[story.source, age(story.published_at)].filter(Boolean).join(" · ")}</span>
                  </p>
                  <h3 className={featured ? "m-clamp-3" : "m-clamp-2"}>
                    <a href={story.url ?? undefined} target="_blank" rel="noopener noreferrer" title={story.headline}>{story.headline}</a>
                  </h3>
                  {featured && story.description && <p className="m-clamp-2">{story.description}</p>}
                  {availability !== "gated" && (
                    <button type="button" className="m-ask-link" aria-label={`${es ? "Explicar" : "Explain"}: ${story.headline}`} onClick={() => {
                      const context = { kind: "news" as const, id: story.id };
                      explain(context, homepageQuestion(context, lang));
                    }}>✦ {es ? "Explicar" : "Explain"}</button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      <div className="m-chips items-center">
        <span className="m-note">{copy.newsMore}</span>
        {[["/markets", es ? "Mercados" : "Markets"], ["/stocks", es ? "Acciones" : "Stocks"], ["/ipos", es ? "OPVs" : "IPOs"], ["/etfs", "ETFs"]].map(([to, label]) => (
          <Link key={to} to={to} className="m-section-action !my-0 px-1">{label}</Link>
        ))}
      </div>
    </MobileSection>
  );
}
