"use client";
import Link from "next/link";
import { useEffect, useState } from "react";

const LIVE_EVENT_URL = "https://www.youtube.com/watch?v=5LRSEebGYvE";
const AUTO_SLIDE_MS = 5500;
const SLIDE_LABELS = ["IIFT 59th Convocation", "QlickStarter Ecosystem"];

export default function HomeHeroSlider() {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }
    const timer = window.setInterval(() => {
      setActive((prev) => (prev + 1) % SLIDE_LABELS.length);
    }, AUTO_SLIDE_MS);
    return () => window.clearInterval(timer);
  }, [paused]);

  const goTo = (index: number) => {
    setActive((index + SLIDE_LABELS.length) % SLIDE_LABELS.length);
  };

  return (
    <section
      className="home-hero hero-slider"
      role="region"
      aria-roledescription="carousel"
      aria-label="Homepage highlights"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setPaused(false);
        }
      }}
    >
      <div className="hero-slider-viewport">
        <div
          className="hero-slider-track"
          style={{ transform: `translateX(-${active * 100}%)` }}
        >
          {/* Slide 1 (loads first): 59th Convocation Banner + Live Event CTA */}
          <div
            className="hero-slide"
            role="group"
            aria-roledescription="slide"
            aria-label="1 of 2: IIFT 59th Convocation Live Event"
            aria-hidden={active !== 0}
          >
            <div className="wrap hero-banner-wrap">
              <div className="hero-banner-card">
                <div className="hero-banner-media">
                  <img
                    src="/images/convocation-59-banner.jpg"
                    alt="IIFT 59th Convocation featuring Chief Guest Piyush Goyal"
                    width={1024}
                    height={576}
                  />
                </div>
                <div className="hero-banner-bar">
                  <div className="hero-banner-info">
                    <span className="live-pill">
                      <span className="live-dot" aria-hidden="true" />
                      Live Event
                    </span>
                    <span className="hero-banner-title">
                      IIFT 59th Convocation · Chief Guest Shri Piyush Goyal
                    </span>
                  </div>
                  <a
                    className="btn live-btn"
                    href={LIVE_EVENT_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    tabIndex={active === 0 ? 0 : -1}
                  >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                      <path d="M8 5.14v13.72a1 1 0 0 0 1.52.85l10.6-6.86a1 1 0 0 0 0-1.7L9.52 4.29A1 1 0 0 0 8 5.14Z" />
                    </svg>
                    Watch Live Event
                  </a>
                </div>
              </div>
            </div>
          </div>

          {/* Slide 2: Original hero ecosystem section */}
          <div
            className="hero-slide"
            role="group"
            aria-roledescription="slide"
            aria-label="2 of 2: Great connections. Greater possibilities."
            aria-hidden={active !== 1}
          >
            <div className="wrap">
              <div>
                <span className="eyebrow">A global alumni–industry innovation ecosystem</span>
                <h1>Great connections. Greater possibilities.</h1>
                <p className="lede">
                  Discover people, ideas and opportunities. Learn practical AI skills, collaborate across industries and build solutions that make a difference.
                </p>
                <div className="cta">
                  <Link className="btn light" href="/join" tabIndex={active === 1 ? 0 : -1}>
                    Join the ecosystem
                  </Link>
                  <Link className="btn outline" href="/discover" tabIndex={active === 1 ? 0 : -1}>
                    Explore opportunities
                  </Link>
                </div>
                <div className="pillars">
                  <span>Connect</span>
                  <span>Learn</span>
                  <span>Innovate</span>
                  <span>Collaborate</span>
                  <span>Grow</span>
                </div>
              </div>
              <div className="collage" aria-hidden="true">
                <div><i>◎</i><b>AI Campus</b><small>Learn AI. Build agents.</small></div>
                <div><i>◇</i><b>Innovation Warehouse</b><small>Ideas looking for builders</small></div>
                <div><i>⟡</i><b>Community</b><small>Alumni, founders, industry</small></div>
                <div><i>Q</i><b>Q Points</b><small>Earned for real contributions</small></div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Slider navigation controls */}
      <div className="wrap hero-slider-controls">
        <div className="hero-slider-dots" role="tablist" aria-label="Choose hero slide">
          {SLIDE_LABELS.map((label, i) => (
            <button
              key={label}
              type="button"
              role="tab"
              aria-selected={active === i}
              aria-label={`Show slide ${i + 1}: ${label}`}
              className={`hero-dot${active === i ? " active" : ""}`}
              onClick={() => goTo(i)}
            >
              <span className="hero-dot-bar" aria-hidden="true" />
              <span className="hero-dot-label">{label}</span>
            </button>
          ))}
        </div>
        <div className="hero-slider-arrows">
          <button
            type="button"
            className="hero-arrow"
            aria-label="Previous slide"
            onClick={() => goTo(active - 1)}
          >
            ‹
          </button>
          <button
            type="button"
            className="hero-arrow"
            aria-label="Next slide"
            onClick={() => goTo(active + 1)}
          >
            ›
          </button>
        </div>
      </div>
    </section>
  );
}
