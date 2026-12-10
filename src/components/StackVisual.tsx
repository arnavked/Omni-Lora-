import { useEffect, useState, type CSSProperties } from "react";
import { PERSONAS, PERSONA_ORDER, type PersonaId } from "../lib/personas";
import { Cpu, Layers, Refresh, Zap } from "./Icons";

const order: PersonaId[] = PERSONA_ORDER;

export default function StackVisual() {
  const [activeIndex, setActiveIndex] = useState(0);
  const active = PERSONAS[order[activeIndex]];

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => {
      setActiveIndex((index) => (index + 1) % order.length);
    }, 3200);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div className="stack-wrap" aria-hidden="true">
      <div className="stack-float stack-float--a">
        <Refresh size={13} />
        <span>no base reload</span>
      </div>
      <div className="stack-float stack-float--b">
        <Zap size={13} />
        <span>tokens streaming</span>
      </div>

      <div className="stack-card">
        <div className="stack-card__top">
          <span className="win-dots">
            <i />
            <i />
            <i />
          </span>
          <span className="stack-path">omni-lora://runtime</span>
          <span className="stack-live">
            <i /> live
          </span>
        </div>

        <div className="stack-body">
          <div className="base-card">
            <div className="base-card__head">
              <span className="base-icon">
                <Cpu size={16} />
              </span>
              <span>Base model</span>
              <span className="tag tag--frozen">frozen</span>
            </div>
            <strong className="base-name">Qwen2.5-7B-Instruct</strong>
            <div className="vram">
              <span className="vram__label">VRAM footprint</span>
              <span className="vram__value">5.6 GB</span>
            </div>
            <div className="vram-bar">
              <i />
            </div>
            <div className="base-meta">
              <span>4-bit NF4</span>
              <span>double quant</span>
              <span>device_map auto</span>
            </div>
          </div>

          <div className="stack-bridge">
            <span className="bridge-line" />
            <span className="bridge-chip">
              <Layers size={12} /> set_adapter()
            </span>
            <span className="bridge-line" />
          </div>

          <div className="adapter-card" style={{ "--tone": active.color } as CSSProperties}>
            <div className="adapter-card__head">
              <span>Active adapter</span>
              <span className="tag" style={{ color: active.color, borderColor: `${active.color}55` }}>
                {active.id}
              </span>
            </div>
            <strong style={{ color: active.color }}>{active.name} mode</strong>
            <p>{active.tagline}</p>
            <div className="adapter-chips">
              {order.map((id) => {
                const item = PERSONAS[id];
                const isActive = id === active.id;
                return (
                  <span
                    key={id}
                    className="adapter-chip"
                    style={{
                      borderColor: isActive ? `${item.color}88` : undefined,
                      background: isActive ? item.glow : undefined,
                      color: isActive ? item.color : undefined,
                    }}
                  >
                    <i style={{ background: item.color }} />
                    {item.short.toLowerCase()}
                  </span>
                );
              })}
            </div>
          </div>
        </div>

        <div className="stack-card__foot">
          <span>
            swap <b>in place</b>
          </span>
          <span>
            reloads <b>0</b>
          </span>
          <span>
            adapters <b>3 / 3</b>
          </span>
        </div>
      </div>
    </div>
  );
}
