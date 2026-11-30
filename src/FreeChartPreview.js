import React from "react";
const EXPLANATIONS = {
  sunSign: "Your Sun sign represents the themes associated with identity and self-expression.",
  moonSign: "Your Moon sign represents emotional needs and inner responses.",
  risingSign: "Your Rising sign describes the outward-facing style associated with your birth time.",
  type: "Your Human Design type is a starting point for exploring your energy pattern.",
  authority: "Human Design authority describes a reflective approach to personal decisions."
};
export default function FreeChartPreview({ preview, onAgain, onExplore }) {
  const astrology = preview?.astrology || {};
  const humanDesign = preview?.humanDesign || {};
  const items = [
    ["Sun sign", astrology.sunSign, EXPLANATIONS.sunSign],
    ["Moon sign", astrology.moonSign, EXPLANATIONS.moonSign],
    ["Rising sign", astrology.risingSign, EXPLANATIONS.risingSign],
    ["Human Design type", humanDesign.type, EXPLANATIONS.type],
    ["Human Design authority", humanDesign.authority, EXPLANATIONS.authority]
  ];
  return (
    <main className="free-result section">
      <p className="section-label">Your free Soular reading</p>
      <h1 className="section-title">Your stars at a glance</h1>
      <p className="free-intro">
        A simple introduction to your chart, ready to explore right here.
        You're welcome to screenshot these results.
      </p>
      <div className="free-result-grid">
        {items.map(([name,value,explanation]) => (
          <section className="free-result-item" key={name}>
            <p className="free-result-label">{name}</p>
            <h2>{value || "Unavailable"}</h2>
            <p>{explanation}</p>
          </section>
        ))}
      </div>
      <p className="free-privacy-note">
        This free preview has not been saved to an account. Closing or refreshing
        this page removes the displayed chart from Soular's in-page session.
        The free preview does not use Cosmyra AI.
      </p>
      <div className="free-actions">
        <button className="btn-primary" type="button" onClick={onAgain}>
          Start another preview
        </button>
        <button className="guest-secondary" type="button" onClick={onExplore}>
          Explore membership options
        </button>
      </div>
      <p className="free-upgrade-copy">
        Future expanded member reports can explore the full gates, channels,
        and interpretations. In-depth reports and secure email delivery are
        not yet available for purchase.
      </p>
    </main>
  );
}
