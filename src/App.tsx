import { useEffect, useState } from "react";
import Playground from "./components/Playground";
import StackVisual from "./components/StackVisual";
import { Architecture, FAQ, Features, Metrics, Personas, Quickstart, SectionHead } from "./components/Sections";
import {
  ArrowRight,
  ArrowUpRight,
  BoltCircle,
  Book,
  Github,
  Layers,
  Menu,
  Close,
  Sparkles,
  Terminal,
  Zap,
} from "./components/Icons";

const REPO = "https://github.com/arnavked/Omni-Lora-";
const COLAB =
  "https://colab.research.google.com/github/arnavked/Omni-Lora-/blob/main/Omni_Lora.ipynb";

const NAV_LINKS = [
  { href: "#playground", label: "Playground" },
  { href: "#architecture", label: "Architecture" },
  { href: "#features", label: "Features" },
  { href: "#quickstart", label: "Quickstart" },
  { href: "#faq", label: "FAQ" },
];

function Logo() {
  return (
    <a className="logo" href="#top" aria-label="Omni-LoRA home">
      <span className="logo__mark" aria-hidden="true">
        <svg viewBox="0 0 32 32" fill="none">
          <path
            d="M8 22.5 16 7l8 15.5"
            stroke="url(#logo-grad)"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="16" cy="25" r="2.4" fill="url(#logo-grad)" />
          <defs>
            <linearGradient id="logo-grad" x1="8" y1="7" x2="24" y2="27">
              <stop stopColor="#a78bfa" />
              <stop offset="0.55" stopColor="#818cf8" />
              <stop offset="1" stopColor="#22d3ee" />
            </linearGradient>
          </defs>
        </svg>
      </span>
      <span className="logo__text">
        Omni<span>-LoRA</span>
      </span>
    </a>
  );
}

function Nav() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <header className={`nav ${scrolled ? "is-scrolled" : ""}`}>
      <div className="container nav__inner">
        <Logo />

        <nav className="nav__links" aria-label="Main navigation">
          {NAV_LINKS.map((link) => (
            <a key={link.href} href={link.href}>
              {link.label}
            </a>
          ))}
        </nav>

        <div className="nav__actions">
          <a className="nav__github" href={REPO} target="_blank" rel="noreferrer">
            <Github size={15} /> GitHub
          </a>
          <a className="btn btn--small btn--primary" href="#playground">
            Try it live <ArrowRight size={14} />
          </a>
          <button
            type="button"
            className="nav__toggle"
            onClick={() => setOpen((value) => !value)}
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
          >
            {open ? <Close size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {open ? (
        <div className="nav__mobile">
          {NAV_LINKS.map((link) => (
            <a key={link.href} href={link.href} onClick={() => setOpen(false)}>
              {link.label} <ArrowUpRight size={14} />
            </a>
          ))}
          <a href={REPO} target="_blank" rel="noreferrer" onClick={() => setOpen(false)}>
            GitHub repository <Github size={14} />
          </a>
          <a
            className="btn btn--primary"
            href="#playground"
            onClick={() => setOpen(false)}
          >
            Try it live <ArrowRight size={15} />
          </a>
        </div>
      ) : null}
    </header>
  );
}

function Hero() {
  return (
    <section className="hero" id="top">
      <div className="hero__glow" aria-hidden="true" />
      <div className="container hero__inner">
        <div className="hero__copy">
          <span className="hero__badge" data-reveal>
            <span className="pulse-dot" /> Live playground · Groq API · Runtime LoRA stack
          </span>

          <h1 data-reveal>
            One base model.
            <br />
            <span className="gradient-text">Every</span>{" "}
            <span className="serif">personality.</span>
          </h1>

          <p className="hero__lede" data-reveal>
            Omni-LoRA decouples who answers from what the model knows. The repo runs one frozen
            4-bit backbone with hot-swapped LoRA adapters. The live playground streams the same
            three personas from Groq — no GPU required.
          </p>

          <div className="hero__actions" data-reveal>
            <a className="btn btn--primary" href="#playground">
              <Sparkles size={16} /> Try it live
            </a>
            <a className="btn btn--ghost" href={REPO} target="_blank" rel="noreferrer">
              <Github size={16} /> Star on GitHub
            </a>
          </div>

          <div className="hero__meta" data-reveal>
            <a href={COLAB} target="_blank" rel="noreferrer">
              <BoltCircle size={14} /> Open in Colab <ArrowUpRight size={12} />
            </a>
            <span className="dot-sep" />
            <span>MIT licensed</span>
            <span className="dot-sep" />
            <span>No GPU needed to try it</span>
          </div>

          <dl className="hero__stats" data-reveal>
            <div>
              <dt>Adapters</dt>
              <dd>3</dd>
            </div>
            <div>
              <dt>Base VRAM</dt>
              <dd>&lt; 6<span>GB</span></dd>
            </div>
            <div>
              <dt>Reloads</dt>
              <dd>0</dd>
            </div>
            <div>
              <dt>Swap time</dt>
              <dd className="is-mono">~ms</dd>
            </div>
          </dl>
        </div>

        <div className="hero__visual" data-reveal>
          <StackVisual />
        </div>
      </div>

      <div className="container">
        <div className="stack-strip" data-reveal>
          <span>Built with</span>
          <div>
            <span>PyTorch</span>
            <i />
            <span>Transformers</span>
            <i />
            <span>PEFT</span>
            <i />
            <span>bitsandbytes</span>
            <i />
            <span>Gradio</span>
          </div>
        </div>
      </div>
    </section>
  );
}

function Roadmap() {
  const items = [
    { icon: <Layers size={16} />, title: "Persist adapters", body: "Save and load adapters independently from the base checkpoint." },
    { icon: <Terminal size={16} />, title: "FastAPI service", body: "Wrap inference in a multi-tenant API with per-persona routing." },
    { icon: <Zap size={16} />, title: "Continuous batching", body: "Serve concurrent requests across personas without head-of-line blocking." },
    { icon: <Book size={16} />, title: "Adapter marketplace", body: "A plugin surface for loading external LoRA weights." },
  ];

  return (
    <section className="section section--tight" id="roadmap">
      <div className="container">
        <SectionHead
          index="08"
          label="Roadmap"
          title={
            <>
              A working system
              <br />
              <span className="serif">with a next chapter.</span>
            </>
          }
          copy="The hosted playground is live. These are the pieces that turn the self-hosted LoRA stack into a multi-tenant service."
        />
        <div className="roadmap" data-reveal>
          {items.map((item, index) => (
            <div className="roadmap__item" key={item.title}>
              <span className="roadmap__index">0{index + 1}</span>
              <span className="roadmap__icon">{item.icon}</span>
              <b>{item.title}</b>
              <p>{item.body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer__cta" data-reveal>
          <div>
            <span className="eyebrow">
              <span className="eyebrow__dot" /> Ready when you are
            </span>
            <h2>
              Stop reloading the model.
              <br />
              <span className="serif">Start swapping personalities.</span>
            </h2>
          </div>
          <div className="footer__cta-actions">
            <a className="btn btn--primary" href={COLAB} target="_blank" rel="noreferrer">
              <BoltCircle size={16} /> Run it in Colab
            </a>
            <a className="btn btn--ghost" href={REPO} target="_blank" rel="noreferrer">
              <Github size={16} /> View source
            </a>
          </div>
        </div>

        <div className="footer__bottom">
          <div className="footer__brand">
            <Logo />
            <p>
              Multi-persona inference from a single quantized backbone, with a live hosted
              playground and a self-hosted LoRA stack.
            </p>
          </div>

          <div className="footer__cols">
            <div>
              <span>Explore</span>
              {NAV_LINKS.slice(0, 4).map((link) => (
                <a key={link.href} href={link.href}>
                  {link.label}
                </a>
              ))}
            </div>
            <div>
              <span>Project</span>
              <a href={REPO} target="_blank" rel="noreferrer">
                GitHub
              </a>
              <a href={COLAB} target="_blank" rel="noreferrer">
                Colab notebook
              </a>
              <a href={`${REPO}/blob/main/README.md`} target="_blank" rel="noreferrer">
                README
              </a>
              <a href={`${REPO}/blob/main/LICENSE`} target="_blank" rel="noreferrer">
                MIT License
              </a>
            </div>
            <div>
              <span>Status</span>
              <span className="footer__status">
                <i /> Live on Groq
              </span>
              <span className="footer__muted">Edge proxy · Vercel</span>
              <span className="footer__muted">LoRA stack · GPU host</span>
            </div>
          </div>
        </div>

        <div className="footer__legal">
          <span>© {new Date().getFullYear()} Omni-LoRA. MIT licensed.</span>
          <span>
            Built by{" "}
            <a href="https://github.com/arnavked" target="_blank" rel="noreferrer">
              @arnavked
            </a>
            . Hosted playground runs live on Groq.
          </span>
        </div>
      </div>
    </footer>
  );
}

export default function App() {
  useEffect(() => {
    const nodes = Array.from(document.querySelectorAll<HTMLElement>("[data-reveal]"));
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      nodes.forEach((node) => node.classList.add("is-in"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-in");
            observer.unobserve(entry.target);
          }
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.1 },
    );

    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, []);

  return (
    <>
      <Nav />
      <main>
        <Hero />
        <Playground />
        <Architecture />
        <Features />
        <Personas />
        <Metrics />
        <Quickstart />
        <FAQ />
        <Roadmap />
      </main>
      <Footer />
    </>
  );
}
