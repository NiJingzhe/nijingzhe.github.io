import React, { useMemo, useState } from 'react';
import { sfx } from '../engine/sfx';
import type { Locale } from '../types/blog';

interface ArticleWidgetProps {
  name: string;
  locale: Locale;
}

/* ==========================================================================
   Widget 1: INTACT Dual Flow (LOCAL attached vs GOAL detached sg)
   ========================================================================== */

type DualFlowMode = 'local' | 'goal_sg' | 'goal_no_sg';
type EnvState = 'free' | 'contact';

const IntactDualFlowWidget: React.FC<{ locale: Locale }> = ({ locale }) => {
  const [mode, setMode] = useState<DualFlowMode>('goal_sg');
  const [envState, setEnvState] = useState<EnvState>('contact');
  const zh = locale === 'zh';

  const copy = {
    title: zh
      ? 'WIDGET 01 // INTACT 双流梯度与不对称拓扑'
      : 'WIDGET 01 // INTACT Dual-Flow & Asymmetric Gradients',
    modes: {
      local: 'LOCAL · attached',
      goal_sg: 'GOAL · detached (sg)',
      goal_no_sg: 'GOAL · no sg (distort)',
    },
    states: {
      free: zh ? '悬空 / Free Space' : 'Free Space',
      contact: zh ? '接触积木 / Contact' : 'Contact (PushT)',
    },
    targetNode: mode === 'local' ? 'o_{t+1}' : 'o_g',
    targetLatent: mode === 'local' ? 'z_{t+1}' : 'z_g',
    diffLabel: mode === 'local' ? 'm = Δz = z_{t+1} - z_t' : 'm = z_g - z_t',
    explain: (() => {
      if (mode === 'local') {
        if (zh) {
          return envState === 'contact'
            ? 'LOCAL 流（K=1）：ViT 同时从 o_t 与 o_{t+1} 接收反向传播梯度，迫使潜空间编码与积木局部接触动力学直接对齐。'
            : 'LOCAL 流（悬空）：无接触约束下位移几乎线性，attached 双端梯度稳定牵引编码器形成局部速度场。';
        }
        return envState === 'contact'
          ? 'LOCAL flow (K=1): ViT receives gradients from both o_t and o_{t+1}, aligning latent features directly with local contact dynamics.'
          : 'LOCAL flow (free space): Nearly linear displacement with attached dual-end gradients shaping a local velocity field.';
      }
      if (mode === 'goal_sg') {
        if (zh) {
          return envState === 'contact'
            ? 'GOAL 流（sg）：z_g 作为只读坐标；梯度仍经 z_t 回到 ViT（不是只训策略！）。接触时同一个 m 要靠 z_t⊙m 判断推哪一翼。'
            : 'GOAL 流（sg）：z_g 只读、不被改动。本质是 hindsight 重标注的目标条件行为克隆，MLP 学「看终点迈第一步」，同时微调 z_t。';
        }
        return envState === 'contact'
          ? 'GOAL flow (sg): z_g is read-only, but gradients still reach the ViT through z_t. In contact, z_t⊙m decides which wing to push.'
          : 'GOAL flow (sg): z_g is a read-only anchor. This is hindsight-relabeled goal-conditioned BC; the MLP learns the first step toward a far goal.';
      }
      return zh
        ? '去掉 sg：「第一步动作」的损失会去改 z_g 的坐标，编码器为了让这个多步难题好学而把终点往「好解码」的位置挪，和 LOCAL 建立的局部几何打架。注意不是坍缩成常数——那样动作根本无法预测，损失不允许。'
        : 'Without sg, the first-action loss moves z_g itself: the encoder warps goal coordinates to make a multi-step problem easier, fighting the local geometry built by LOCAL. This is distortion, not constant collapse, which the action loss would forbid.';
    })(),
    gradStatus:
      mode === 'local'
        ? zh
          ? '梯度状态：E_θ 双端回传 (attached)'
          : 'Gradients: E_θ attached on both ends'
        : mode === 'goal_sg'
          ? zh
            ? '梯度状态：目标端 sg 阻断 (detached)'
            : 'Gradients: target detached via sg'
          : zh
            ? '梯度状态：目标端被动作损失拉扯 → 几何扭曲'
            : 'Gradients: goal end pulled by action loss → warped geometry',
  };

  const isCollapse = mode === 'goal_no_sg';
  const isSg = mode === 'goal_sg';

  return (
    <section className="article-widget" aria-label={copy.title}>
      <div className="widget-header">
        <span className="widget-title">{copy.title}</span>
        <span className={`widget-badge ${isCollapse ? 'is-danger' : ''}`}>
          {copy.gradStatus}
        </span>
      </div>

      <div className="widget-controls">
        <div className="widget-tabs" role="group" aria-label="Flow mode">
          {(['local', 'goal_sg', 'goal_no_sg'] as DualFlowMode[]).map((m) => (
            <button
              key={m}
              type="button"
              className={`widget-btn ${mode === m ? 'is-active' : ''} ${m === 'goal_no_sg' && mode === m ? 'is-danger' : ''}`}
              onClick={() => {
                sfx.tick();
                setMode(m);
              }}
            >
              {copy.modes[m]}
            </button>
          ))}
        </div>

        <div className="widget-tabs" role="group" aria-label="Physical state">
          {(['free', 'contact'] as EnvState[]).map((st) => (
            <button
              key={st}
              type="button"
              className={`widget-btn ${envState === st ? 'is-active' : ''}`}
              onClick={() => {
                sfx.tick();
                setEnvState(st);
              }}
            >
              {copy.states[st]}
            </button>
          ))}
        </div>
      </div>

      <div className="widget-svg-wrap">
        <svg viewBox="0 0 640 220" className="widget-svg" role="img" aria-label={copy.title}>
          <defs>
            <marker
              id="arrow-fwd"
              markerWidth="7"
              markerHeight="7"
              refX="6"
              refY="3.5"
              orient="auto"
            >
              <path d="M0,0 L7,3.5 L0,7 Z" fill="var(--soft)" />
            </marker>
            <marker
              id="arrow-grad"
              markerWidth="7"
              markerHeight="7"
              refX="6"
              refY="3.5"
              orient="auto"
            >
              <path d="M0,0 L7,3.5 L0,7 Z" fill="var(--accent)" />
            </marker>
          </defs>

          {/* Top Branch: o_t -> E_theta -> z_t */}
          <rect x="14" y="24" width="66" height="36" fill="var(--surface)" stroke="var(--rule)" />
          <text x="47" y="46" textAnchor="middle" fill="var(--ink)" fontSize="13">o_t</text>

          <line x1="80" y1="42" x2="118" y2="42" stroke="var(--soft)" strokeWidth="1.4" markerEnd="url(#arrow-fwd)" />

          <rect x="120" y="20" width="84" height="44" fill="var(--surface)" stroke="var(--ink)" />
          <text x="162" y="40" textAnchor="middle" fill="var(--ink)" fontSize="12">ViT E_θ</text>
          <text x="162" y="55" textAnchor="middle" fill="var(--muted)" fontSize="10">
            {envState === 'contact' ? 'contact feat' : 'free feat'}
          </text>

          <line x1="204" y1="42" x2="246" y2="42" stroke="var(--soft)" strokeWidth="1.4" markerEnd="url(#arrow-fwd)" />

          <rect x="248" y="24" width="64" height="36" fill="var(--surface)" stroke="var(--link)" />
          <text x="280" y="46" textAnchor="middle" fill="var(--link)" fontSize="13">z_t</text>

          {/* Backprop arrow on top branch (always active) */}
          <line
            x1="246"
            y1="30"
            x2="208"
            y2="30"
            stroke="var(--accent)"
            strokeWidth="1.6"
            markerEnd="url(#arrow-grad)"
          />
          <text x="226" y="22" textAnchor="middle" fill="var(--accent)" fontSize="9.5">∇θ</text>

          {/* Bottom Branch: o_{t+1}/o_g -> E_theta -> y */}
          <rect x="14" y="136" width="66" height="36" fill="var(--surface)" stroke="var(--rule)" />
          <text x="47" y="158" textAnchor="middle" fill="var(--ink)" fontSize="13">{copy.targetNode}</text>

          <line x1="80" y1="154" x2="118" y2="154" stroke="var(--soft)" strokeWidth="1.4" markerEnd="url(#arrow-fwd)" />

          <rect
            x="120"
            y="132"
            width="84"
            height="44"
            fill="var(--surface)"
            stroke={isCollapse ? 'var(--accent)' : 'var(--rule)'}
          />
          <text x="162" y="152" textAnchor="middle" fill="var(--ink)" fontSize="12">ViT E_θ</text>
          <text x="162" y="167" textAnchor="middle" fill="var(--muted)" fontSize="10">shared</text>

          <line x1="204" y1="154" x2="246" y2="154" stroke="var(--soft)" strokeWidth="1.4" markerEnd="url(#arrow-fwd)" />

          <rect
            x="248"
            y="136"
            width="64"
            height="36"
            fill="var(--surface)"
            stroke={isSg ? 'var(--muted)' : 'var(--accent)'}
            strokeDasharray={isSg ? '4 3' : undefined}
          />
          <text
            x="280"
            y="158"
            textAnchor="middle"
            fill={isSg ? 'var(--muted)' : 'var(--ink)'}
            fontSize="13"
          >
            {copy.targetLatent}
          </text>

          {/* Bottom gradient state */}
          {isSg ? (
            <>
              <line x1="244" y1="142" x2="226" y2="142" stroke="var(--muted)" strokeWidth="1.3" strokeDasharray="3 3" />
              <rect x="208" y="128" width="22" height="16" fill="var(--bg)" stroke="var(--accent)" />
              <text x="219" y="139" textAnchor="middle" fill="var(--accent)" fontSize="9.5" fontWeight="600">sg</text>
            </>
          ) : (
            <>
              <line
                x1="246"
                y1="142"
                x2="208"
                y2="142"
                stroke="var(--accent)"
                strokeWidth="1.6"
                markerEnd="url(#arrow-grad)"
              />
              <text x="226" y="134" textAnchor="middle" fill="var(--accent)" fontSize="9.5">
                {isCollapse ? '∇θ!!' : '∇θ'}
              </text>
            </>
          )}

          {/* Difference node m = y - z_t */}
          <line x1="312" y1="42" x2="338" y2="86" stroke="var(--soft)" strokeWidth="1.3" markerEnd="url(#arrow-fwd)" />
          <line x1="312" y1="154" x2="338" y2="112" stroke="var(--soft)" strokeWidth="1.3" markerEnd="url(#arrow-fwd)" />

          <rect x="338" y="76" width="144" height="44" fill="var(--surface)" stroke="var(--ochre)" />
          <text x="410" y="95" textAnchor="middle" fill="var(--ochre)" fontSize="11" fontWeight="600">
            {mode === 'local' ? 'm = z_{t+1} - z_t' : 'm = z_g - z_t'}
          </text>
          <text x="410" y="111" textAnchor="middle" fill="var(--muted)" fontSize="8.5">
            {isCollapse ? 'z_g warped by ∇a-loss' : '[z_t; m; z_t⊙m; A(a^-)]'}
          </text>

          {/* 4-slot to 3-layer MLP -> a_t */}
          <line x1="482" y1="98" x2="504" y2="98" stroke="var(--soft)" strokeWidth="1.4" markerEnd="url(#arrow-fwd)" />

          <rect x="506" y="74" width="68" height="48" fill="var(--surface)" stroke="var(--ink)" />
          <text x="540" y="95" textAnchor="middle" fill="var(--ink)" fontSize="11.5">MLP G_η</text>
          <text x="540" y="110" textAnchor="middle" fill="var(--muted)" fontSize="9.5">3-layer</text>

          <line x1="574" y1="98" x2="596" y2="98" stroke="var(--accent)" strokeWidth="1.5" markerEnd="url(#arrow-grad)" />
          <text x="616" y="102" textAnchor="middle" fill="var(--accent)" fontSize="13" fontWeight="600">
            {isCollapse ? 'a_t?' : 'a_t'}
          </text>

          {/* Action history input */}
          <text x="411" y="196" textAnchor="middle" fill="var(--muted)" fontSize="10">
            {envState === 'contact'
              ? 'a_s^- (contact impulse history)'
              : 'a_s^- (free kinematic inertia)'}
          </text>
          <line x1="411" y1="182" x2="411" y2="122" stroke="var(--rule)" strokeWidth="1.2" strokeDasharray="3 3" markerEnd="url(#arrow-fwd)" />
        </svg>
      </div>

      <p className="widget-caption">{copy.explain}</p>
    </section>
  );
};

/* ==========================================================================
   Widget 2: Riemann Chord Lab (3 Interactive Tabs)
   ========================================================================== */

type RiemannTab = 'chord' | 'concentration' | 'cutlocus';

const RiemannChordLabWidget: React.FC<{ locale: Locale }> = ({ locale }) => {
  const [tab, setTab] = useState<RiemannTab>('chord');
  const [angleDeg, setAngleDeg] = useState(110);
  const [effDim, setEffDim] = useState(53);
  const [offsetDelta, setOffsetDelta] = useState(0);
  const [head, setHead] = useState<'mse' | 'gmm'>('gmm');
  const zh = locale === 'zh';

  // Tab 1 math
  const thetaRad = (angleDeg * Math.PI) / 180;
  const sinT = Math.sin(angleDeg === 180 ? Math.PI : thetaRad);
  const cosT = Math.cos(thetaRad);
  const chordLen = 2 * Math.sin(thetaRad / 2);
  const normalErr = cosT - 1;
  const R = 84;
  const cx = 160;
  const cy = 148;
  const zx = cx + R * Math.sin(thetaRad);
  const zy = cy - R * Math.cos(thetaRad);
  const tanX = cx + R * Math.sin(thetaRad);
  const tanY = cy - R;
  const largeArc = angleDeg > 180 ? 1 : 0;

  // Tab 2 curve p(c) ~ (1 - c^2)^((d-3)/2)
  const concentrationPath = useMemo(() => {
    const exp = Math.max(0, (effDim - 3) / 2);
    const pts: string[] = [];
    const steps = 80;
    for (let i = 0; i <= steps; i += 1) {
      const c = -1 + (2 * i) / steps;
      const val = Math.pow(Math.max(0, 1 - c * c), exp);
      const px = 30 + ((c + 1) / 2) * 300;
      const py = 175 - val * 128;
      pts.push(`${i === 0 ? 'M' : 'L'}${px.toFixed(1)},${py.toFixed(1)}`);
    }
    return pts.join(' ');
  }, [effDim]);

  const sigma = 1 / Math.sqrt(effDim);
  const zScoreAntipodal = Math.sqrt(effDim);

  // Tab 3 Cut Locus weights
  const wRight = 1 / (1 + Math.exp(-offsetDelta * 4.5));
  const wLeft = 1 - wRight;
  const isCollision = Math.abs(offsetDelta) < 0.24;
  const startX = 180 + offsetDelta * 56;
  const avgDirX = (wRight - wLeft) * 58;
  // A GMM head commits to one mode: its first step heads toward that branch's control point.
  const goRight = wRight >= 0.5;
  const modeDx = (goRight ? 266 : 94) - startX;
  const modeDy = 115 - 200;
  const modeLen = Math.hypot(modeDx, modeDy);
  const actDx = head === 'mse' ? avgDirX : (modeDx / modeLen) * 64;
  const actDy = head === 'mse' ? -64 : (modeDy / modeLen) * 64;

  return (
    <section className="article-widget" aria-label="Riemannian Geometry & Chord Lab">
      <div className="widget-header">
        <span className="widget-title">
          {zh
            ? 'WIDGET 02 // 黎曼切空间、高维集中与割迹实验台'
            : 'WIDGET 02 // Tangent Space, Concentration & Cut Locus Lab'}
        </span>
      </div>

      <div className="widget-controls">
        <div className="widget-tabs" role="tablist" aria-label="Geometry lab modes">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'chord'}
            className={`widget-btn ${tab === 'chord' ? 'is-active' : ''}`}
            onClick={() => {
              sfx.tick();
              setTab('chord');
            }}
          >
            {zh ? '弦向量投影' : 'Chord vs Tangent'}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'concentration'}
            className={`widget-btn ${tab === 'concentration' ? 'is-active' : ''}`}
            onClick={() => {
              sfx.tick();
              setTab('concentration');
            }}
          >
            {zh ? '高维赤道锁定' : 'High-Dim Lock'}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'cutlocus'}
            className={`widget-btn ${tab === 'cutlocus' ? 'is-active' : ''}`}
            onClick={() => {
              sfx.tick();
              setTab('cutlocus');
            }}
          >
            {zh ? '拓扑孔洞 / 割迹' : 'Cut Locus'}
          </button>
        </div>
      </div>

      {tab === 'chord' && (
        <div className="widget-split">
          <div className="widget-svg-wrap">
            <svg viewBox="0 0 320 250" className="widget-svg" role="img" aria-label="Chord vs Tangent projection">
              {/* Unit sphere circle */}
              <circle cx={cx} cy={cy} r={R} fill="none" stroke="var(--rule)" strokeWidth="1.3" />
              {/* Tangent plane T_{z_s} S */}
              <line x1="28" y1={cy - R} x2="292" y2={cy - R} stroke="var(--muted)" strokeWidth="1.2" strokeDasharray="4 3" />
              <text x="32" y={cy - R - 8} fill="var(--muted)" fontSize="10.5">T_z_s S</text>

              {/* Geodesic arc from north pole to z_g */}
              <path
                d={`M ${cx} ${cy - R} A ${R} ${R} 0 ${largeArc} 1 ${zx.toFixed(1)} ${zy.toFixed(1)}`}
                fill="none"
                stroke="var(--ink)"
                strokeWidth="2"
              />

              {/* Tangential projection m_perp along tangent plane */}
              <line
                x1={cx}
                y1={cy - R}
                x2={tanX}
                y2={tanY}
                stroke="var(--link)"
                strokeWidth="2.4"
              />

              {/* Dashed normal error m^perp from tangent line down to z_g */}
              <line
                x1={tanX}
                y1={tanY}
                x2={zx}
                y2={zy}
                stroke="var(--ochre)"
                strokeWidth="1.6"
                strokeDasharray="3 3"
              />

              {/* Cinnabar chord m = z_g - z_s piercing interior */}
              <line
                x1={cx}
                y1={cy - R}
                x2={zx}
                y2={zy}
                stroke="var(--accent)"
                strokeWidth="2.2"
              />

              {/* Points */}
              <circle cx={cx} cy={cy - R} r="4" fill="var(--ink)" />
              <text x={cx - 14} y={cy - R - 8} fill="var(--ink)" fontSize="11">z_s</text>

              <circle cx={zx} cy={zy} r="4.5" fill="var(--accent)" />
              <text
                x={zx + (zx >= cx ? 10 : -22)}
                y={zy + 4}
                fill="var(--accent)"
                fontSize="11"
              >
                z_g
              </text>
            </svg>
          </div>

          <div className="widget-panel">
            <label className="widget-slider-label">
              <span>{zh ? `极角 θ = ${angleDeg}°` : `Polar angle θ = ${angleDeg}°`}</span>
              <input
                type="range"
                min={10}
                max={180}
                step={1}
                value={angleDeg}
                onChange={(e) => setAngleDeg(Number(e.target.value))}
                className="widget-slider"
              />
            </label>

            <div className="widget-presets">
              {[45, 90, 150, 180].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  className={`widget-btn ${angleDeg === preset ? 'is-active' : ''}`}
                  onClick={() => {
                    sfx.tick();
                    setAngleDeg(preset);
                  }}
                >
                  {preset}°
                </button>
              ))}
            </div>

            <div className="widget-metrics">
              <div>
                <span className="metric-k">||m_⊥|| = sin θ</span>
                <span className="metric-v is-link">{Math.abs(sinT).toFixed(3)}</span>
              </div>
              <div>
                <span className="metric-k">m^⊥ = cos θ - 1</span>
                <span className="metric-v is-ochre">{normalErr.toFixed(3)}</span>
              </div>
              <div>
                <span className="metric-k">||m|| / θ</span>
                <span className="metric-v">{(chordLen / Math.max(0.01, thetaRad)).toFixed(3)}</span>
              </div>
            </div>

            <p className="widget-caption">
              {angleDeg >= 172
                ? zh
                  ? '对跖点 (θ ≈ 180°)：切向分量 sin θ → 0。但 m = -2z_s 仍唯一确定 z_g，信息没丢；真正的问题是测地线有无穷多条，「最优第一步」本身不唯一。'
                  : 'Antipodal (θ ≈ 180°): sin θ → 0, yet m = -2z_s still pins down z_g. No information is lost; the optimal first step itself becomes non-unique.'
                : zh
                  ? '红线是弦 m = z_g - z_s，穿进球内；蓝线是它的切向投影 sin θ·u，方向正好是测地线方向；虚线是法向分量。MLP 只需学一个标量修正并去掉法向——是「好不好学」，不是「能不能学」。'
                  : 'The cinnabar chord pierces the sphere; its blue tangential projection sin θ·u points exactly along the geodesic. The MLP only needs a scalar fix plus normal removal: a question of ease, not possibility.'}
            </p>
          </div>
        </div>
      )}

      {tab === 'concentration' && (
        <div className="widget-split">
          <div className="widget-svg-wrap">
            <svg viewBox="0 0 360 210" className="widget-svg" role="img" aria-label="High dimensional concentration">
              {/* Equatorial band |c| <= 2*sigma */}
              <rect
                x={Math.max(30, 180 - 2 * sigma * 150)}
                y="32"
                width={Math.min(300, 4 * sigma * 150)}
                height="143"
                fill="var(--link)"
                fillOpacity="0.14"
              />
              {/* Antipodal zone c < -0.866 */}
              <rect x="30" y="32" width="20.1" height="143" fill="var(--accent)" fillOpacity="0.18" />

              {/* Axes */}
              <line x1="30" y1="175" x2="330" y2="175" stroke="var(--rule)" strokeWidth="1.2" />
              <line x1="180" y1="28" x2="180" y2="178" stroke="var(--muted)" strokeWidth="1" strokeDasharray="3 3" />

              {/* Density curve */}
              <path d={concentrationPath} fill="none" stroke="var(--ink)" strokeWidth="2" />

              <text x="30" y="192" fill="var(--accent)" fontSize="10">-1 (180°)</text>
              <text x="180" y="192" textAnchor="middle" fill="var(--link)" fontSize="10">0 (90° equator)</text>
              <text x="330" y="192" textAnchor="end" fill="var(--muted)" fontSize="10">+1 (0°)</text>
            </svg>
          </div>

          <div className="widget-panel">
            <label className="widget-slider-label">
              <span>{zh ? `有效秩 d_eff = ${effDim}` : `Effective rank d_eff = ${effDim}`}</span>
              <input
                type="range"
                min={3}
                max={64}
                step={1}
                value={effDim}
                onChange={(e) => setEffDim(Number(e.target.value))}
                className="widget-slider"
              />
            </label>

            <div className="widget-presets">
              <button
                type="button"
                className={`widget-btn ${effDim === 3 ? 'is-active' : ''}`}
                onClick={() => {
                  sfx.tick();
                  setEffDim(3);
                }}
              >
                3D (d=3)
              </button>
              <button
                type="button"
                className={`widget-btn ${effDim === 53 ? 'is-active' : ''}`}
                onClick={() => {
                  sfx.tick();
                  setEffDim(53);
                }}
              >
                SADL (erank=53)
              </button>
              <button
                type="button"
                className={`widget-btn ${effDim === 5 ? 'is-active' : ''}`}
                onClick={() => {
                  sfx.tick();
                  setEffDim(5);
                }}
              >
                {zh ? '单任务流形 (d≈5)' : 'One task (d≈5)'}
              </button>
            </div>

            <div className="widget-metrics">
              <div>
                <span className="metric-k">σ = 1/√d_eff</span>
                <span className="metric-v is-link">{sigma.toFixed(3)}</span>
              </div>
              <div>
                <span className="metric-k">z-score → 180°</span>
                <span className="metric-v is-accent">{zScoreAntipodal.toFixed(1)}σ</span>
              </div>
            </div>

            <p className="widget-caption">
              {effDim <= 6
                ? zh
                  ? `d=${effDim} 时分布很宽，大角度并不罕见。关键：batch 上 erank≈53 不代表单个任务也这样——PushT 的物理状态只有约 5 个自由度，轨迹内部的夹角落在这条宽曲线上，高维保护不到它。`
                  : `At d=${effDim} the distribution is wide and large angles are common. A batch erank of 53 does not carry over to one task: PushT has about 5 physical DoF, so within-trajectory angles live on this wide curve.`
                : zh
                  ? `d_eff=${effDim}：独立样本几乎都落在 90° 附近，离 180° 有 ${zScoreAntipodal.toFixed(0)} 个标准差。这保护的是「不同样本不挤成一团」，不是「单个任务里不出现大角度」——点「单任务流形」对比。`
                  : `d_eff=${effDim}: independent samples cluster near 90°, ${zScoreAntipodal.toFixed(0)}σ from 180°. This prevents collapse across samples, not large angles within one task. Compare with "One task".`}
            </p>
          </div>
        </div>
      )}

      {tab === 'cutlocus' && (
        <div className="widget-split">
          <div className="widget-svg-wrap">
            <svg viewBox="0 0 360 230" className="widget-svg" role="img" aria-label="Cut locus obstacle bifurcation">
              {/* Obstacle hole */}
              <circle
                cx="180"
                cy="115"
                r="40"
                fill="var(--surface)"
                stroke={isCollision ? 'var(--accent)' : 'var(--rule)'}
                strokeWidth="1.6"
              />
              <text x="180" y="119" textAnchor="middle" fill="var(--muted)" fontSize="10.5">
                {zh ? '物理障碍' : 'Obstacle'}
              </text>

              {/* Left & right curved geodesics */}
              <path
                d={`M ${startX.toFixed(1)} 200 Q 94 115 180 30`}
                fill="none"
                stroke="var(--ochre)"
                strokeWidth={1 + wLeft * 2}
                strokeOpacity={0.35 + wLeft * 0.65}
              />
              <path
                d={`M ${startX.toFixed(1)} 200 Q 266 115 180 30`}
                fill="none"
                stroke="var(--link)"
                strokeWidth={1 + wRight * 2}
                strokeOpacity={0.35 + wRight * 0.65}
              />

              {/* Direct Euclidean chord */}
              <line
                x1={startX}
                y1="200"
                x2="180"
                y2="30"
                stroke="var(--muted)"
                strokeWidth="1.2"
                strokeDasharray="4 3"
              />

              {/* Smooth MLP average action vector */}
              <line
                x1={startX}
                y1="200"
                x2={startX + actDx}
                y2={200 + actDy}
                stroke="var(--accent)"
                strokeWidth="2.4"
              />
              <circle cx={startX + actDx} cy={200 + actDy} r="3.5" fill="var(--accent)" />

              <circle cx="180" cy="30" r="4.5" fill="var(--ink)" />
              <text x="192" y="34" fill="var(--ink)" fontSize="11">z_g</text>

              <circle cx={startX} cy="200" r="4.5" fill="var(--accent)" />
              <text x={startX + 10} y="204" fill="var(--accent)" fontSize="11">z_s</text>
            </svg>
          </div>

          <div className="widget-panel">
            <label className="widget-slider-label">
              <span>{zh ? `横向偏移 δ = ${offsetDelta.toFixed(2)}` : `Lateral offset δ = ${offsetDelta.toFixed(2)}`}</span>
              <input
                type="range"
                min={-1}
                max={1}
                step={0.02}
                value={offsetDelta}
                onChange={(e) => setOffsetDelta(Number(e.target.value))}
                className="widget-slider"
              />
            </label>

            <div className="widget-presets">
              {(['mse', 'gmm'] as const).map((h) => (
                <button
                  key={h}
                  type="button"
                  className={`widget-btn ${head === h ? 'is-active' : ''}`}
                  onClick={() => {
                    sfx.tick();
                    setHead(h);
                  }}
                >
                  {h === 'mse' ? (zh ? 'MSE 头' : 'MSE head') : zh ? 'GMM 头（INTACT）' : 'GMM head (INTACT)'}
                </button>
              ))}
            </div>

            <div className="widget-metrics">
              <div>
                <span className="metric-k">w_L / w_R</span>
                <span className="metric-v">
                  {(wLeft * 100).toFixed(0)}% / {(wRight * 100).toFixed(0)}%
                </span>
              </div>
              <div>
                <span className="metric-k">{zh ? '输出' : 'Output'}</span>
                <span className={`metric-v ${isCollision ? 'is-accent' : 'is-link'}`}>
                  {!isCollision
                    ? zh
                      ? '单侧绕行'
                      : 'CLEAR'
                    : head === 'mse'
                      ? zh
                        ? '平均 → 撞墙'
                        : 'AVERAGE → CRASH'
                      : zh
                        ? '选一侧，但会翻转'
                        : 'PICKS A SIDE, MAY FLIP'}
                </span>
              </div>
            </div>

            <p className="widget-caption">
              {!isCollision
                ? zh
                  ? '偏离对称轴后一侧路径占优，第一步方向明确。不管编码器怎么扭曲潜空间，这条分界线（割迹）都在 (z_s, z_g) → a 这个函数里。'
                  : 'Off-axis, one branch dominates. However the encoder warps the latent space, this cut locus stays inside the map (z_s, z_g) → a.'
                : head === 'mse'
                  ? zh
                    ? 'MSE 回归把左右两个模式平均掉，直撞障碍——这是常被引用的失败方式，但 INTACT 用的不是 MSE。'
                    : 'MSE regression averages the two modes straight into the wall. A common story, but INTACT does not use MSE.'
                  : zh
                    ? 'GMM 头会选定一侧，不会平均。但单步策略没有「我已选左边」的记忆，分界线附近每次重规划都可能翻到另一侧，来回横跳。拖动 δ 跨过 0 看它翻转。'
                    : 'A GMM head commits to one side instead of averaging, but with no memory of its choice it can flip at every replan near the boundary. Drag δ across 0.'}
            </p>
          </div>
        </div>
      )}
    </section>
  );
};

/* ==========================================================================
   Widget 3: PushT SE(2) BCH Commutator
   ========================================================================== */

const PushtBchCommutatorWidget: React.FC<{ locale: Locale }> = ({ locale }) => {
  const [order, setOrder] = useState<'A' | 'B'>('A');
  const [horizonK, setHorizonK] = useState(12);
  const zh = locale === 'zh';

  // Compute distinct final T-block poses for Order A (Push -> Rotate) vs Order B (Rotate -> Push)
  const scale = horizonK / 20;
  const poseA = {
    x: 140 + 46 * scale,
    y: 112 - 18 * scale,
    deg: 28 * scale,
  };
  const poseB = {
    x: 140 + 30 * scale,
    y: 112 + 24 * scale,
    deg: 28 * scale,
  };
  const activePose = order === 'A' ? poseA : poseB;
  const ghostPose = order === 'A' ? poseB : poseA;
  const commutatorGap = Math.hypot(poseA.x - poseB.x, poseA.y - poseB.y);

  const bchCurvePath = useMemo(() => {
    const pts: string[] = [];
    for (let k = 1; k <= 20; k += 1) {
      const r = k / 20;
      const err = r * r;
      const px = 34 + ((k - 1) / 19) * 236;
      const py = 186 - err * 78;
      pts.push(`${k === 1 ? 'M' : 'L'}${px.toFixed(1)},${py.toFixed(1)}`);
    }
    return pts.join(' ');
  }, []);

  const curKx = 34 + ((horizonK - 1) / 19) * 236;
  const curKy = 186 - Math.pow(horizonK / 20, 2) * 78;

  return (
    <section className="article-widget" aria-label="PushT SE(2) Non-commutativity and BCH Expansion">
      <div className="widget-header">
        <span className="widget-title">
          {zh
            ? 'WIDGET 03 // PushT 非交换李群与 BCH 误差累积'
            : 'WIDGET 03 // PushT SE(2) Non-Commutativity & BCH Error'}
        </span>
        <span className="widget-badge">
          {zh ? `位置差 Δ = ${commutatorGap.toFixed(1)} px` : `Gap Δ = ${commutatorGap.toFixed(1)} px`}
        </span>
      </div>

      <div className="widget-controls">
        <div className="widget-tabs" role="group" aria-label="Action order">
          <button
            type="button"
            className={`widget-btn ${order === 'A' ? 'is-active' : ''}`}
            onClick={() => {
              sfx.tick();
              setOrder('A');
            }}
          >
            {zh ? 'Order A: 推 → 转 (g₂·g₁)' : 'Order A: Push → Rotate'}
          </button>
          <button
            type="button"
            className={`widget-btn ${order === 'B' ? 'is-active' : ''}`}
            onClick={() => {
              sfx.tick();
              setOrder('B');
            }}
          >
            {zh ? 'Order B: 转 → 推 (g₁·g₂)' : 'Order B: Rotate → Push'}
          </button>
        </div>

        <div className="widget-presets">
          <button
            type="button"
            className={`widget-btn ${horizonK === 1 ? 'is-active' : ''}`}
            onClick={() => {
              sfx.tick();
              setHorizonK(1);
            }}
          >
            Local K=1
          </button>
          <button
            type="button"
            className={`widget-btn ${horizonK === 15 ? 'is-active' : ''}`}
            onClick={() => {
              sfx.tick();
              setHorizonK(15);
            }}
          >
            Goal K=15
          </button>
        </div>
      </div>

      <label className="widget-slider-label">
        <span>{zh ? `时间步长 K = ${horizonK}` : `Horizon K = ${horizonK}`}</span>
        <input
          type="range"
          min={1}
          max={20}
          step={1}
          value={horizonK}
          onChange={(e) => setHorizonK(Number(e.target.value))}
          className="widget-slider"
        />
      </label>

      <div className="widget-split widget-split--equal">
        <div className="widget-svg-wrap">
          <svg viewBox="0 0 280 210" className="widget-svg" role="img" aria-label="2D PushT SE(2) workspace">
            <rect x="12" y="12" width="256" height="186" fill="none" stroke="var(--rule)" />
            <text x="20" y="28" fill="var(--muted)" fontSize="10">
              {zh ? 'SE(2) 物理桌面 (实线当前 / 虚线对偶)' : 'SE(2) Arena (solid vs ghost alt)'}
            </text>

            {/* Ghost T-block (alternate order) */}
            <g
              transform={`translate(${ghostPose.x.toFixed(1)}, ${ghostPose.y.toFixed(1)}) rotate(${ghostPose.deg.toFixed(1)})`}
              opacity="0.45"
            >
              <path
                d="M -28 -22 L 28 -22 L 28 -6 L 8 -6 L 8 28 L -8 28 L -8 -6 L -28 -6 Z"
                fill="none"
                stroke="var(--muted)"
                strokeWidth="1.4"
                strokeDasharray="3 3"
              />
            </g>

            {/* Active T-block */}
            <g
              transform={`translate(${activePose.x.toFixed(1)}, ${activePose.y.toFixed(1)}) rotate(${activePose.deg.toFixed(1)})`}
            >
              <path
                d="M -28 -22 L 28 -22 L 28 -6 L 8 -6 L 8 28 L -8 28 L -8 -6 L -28 -6 Z"
                fill="var(--surface)"
                stroke="var(--ink)"
                strokeWidth="1.8"
              />
            </g>

            {/* Pusher disc */}
            <circle
              cx={(activePose.x - 36).toFixed(1)}
              cy={(activePose.y + 8).toFixed(1)}
              r="7"
              fill="var(--accent)"
            />

            {/* Discrepancy vector */}
            {commutatorGap > 2 && (
              <line
                x1={activePose.x}
                y1={activePose.y}
                x2={ghostPose.x}
                y2={ghostPose.y}
                stroke="var(--accent)"
                strokeWidth="1.5"
                strokeDasharray="2 2"
              />
            )}
          </svg>
        </div>

        <div className="widget-svg-wrap">
          <svg viewBox="0 0 300 210" className="widget-svg" role="img" aria-label="Euclidean parallelogram and BCH error curve">
            {/* Top inset: Euclidean parallelogram */}
            <text x="20" y="24" fill="var(--muted)" fontSize="10">
              {zh ? '潜空间欧氏减法 (严格可交换):' : 'Latent Euclidean Subtraction (Abelian):'}
            </text>
            <path d="M 48 68 L 130 46 L 208 58 L 126 80 Z" fill="none" stroke="var(--link)" strokeWidth="1.4" />
            <circle cx="48" cy="68" r="3" fill="var(--ink)" />
            <circle cx="208" cy="58" r="3.5" fill="var(--accent)" />
            <text x="34" y="72" fill="var(--ink)" fontSize="9.5">z_s</text>
            <text x="216" y="61" fill="var(--accent)" fontSize="9.5">z_s + m₁ + m₂</text>

            {/* Bottom: O(K^2) BCH error curve */}
            <line x1="34" y1="186" x2="274" y2="186" stroke="var(--rule)" strokeWidth="1.2" />
            <line x1="34" y1="100" x2="34" y2="186" stroke="var(--rule)" strokeWidth="1.2" />
            <path d={bchCurvePath} fill="none" stroke="var(--ochre)" strokeWidth="2" />
            <circle cx={curKx} cy={curKy} r="4.5" fill="var(--accent)" />
            <text x="38" y="108" fill="var(--ochre)" fontSize="10">
              ||Ω_BCH(K)|| ~ O(K²)
            </text>
            <text x="272" y="200" textAnchor="end" fill="var(--muted)" fontSize="9.5">
              K = {horizonK}
            </text>
          </svg>
        </div>
      </div>

      <p className="widget-caption">
        {horizonK <= 2
          ? zh
            ? 'K=1 局部单步窗口内，BCH 二阶李括号 [X₁, X₂] 误差可忽略，g₂·g₁ 与 g₁·g₂ 几乎重合（P3）。'
            : 'At K=1, the second-order BCH bracket [X₁, X₂] is negligible and local actions nearly commute (P3).'
          : zh
            ? `K=${horizonK}：推与转的顺序让终态分裂，交换子按 O(K²) 累积，而潜空间加法天然可交换。INTACT 把这份顺序信息挪进了「位移随基点 z_s 变化」里；goal 分支是监督学习，不要求 z_g − z_s 等于真实变换——K 越大、顺序越要紧，(z_s, z_g) → a 就离「减法 + 小修正」越远。`
            : `At K=${horizonK}, push/rotate order splits the final pose and the commutator grows as O(K²), while latent addition commutes. INTACT moves order information into how displacements vary with z_s; the supervised goal branch never requires z_g − z_s to equal the true transform, but the more order matters, the further (z_s, z_g) → a drifts from "subtraction plus a small fix".`}
      </p>
    </section>
  );
};

/* ==========================================================================
   Widget 4: Intent Alignment (goal chord vs true next step)
   ========================================================================== */

type Pt = { x: number; y: number };

const ALIGN_GOAL: Pt = { x: 300, y: 180 };
const ALIGN_PATHS: Record<'open' | 'wall', Pt[]> = {
  open: [
    { x: 60, y: 180 },
    { x: 300, y: 180 },
  ],
  // Start hugs the wall, so the first step must back away from the goal (cos < 0).
  wall: [
    { x: 150, y: 180 },
    { x: 120, y: 40 },
    { x: 240, y: 40 },
    { x: 300, y: 180 },
  ],
};

/** Point and unit tangent at arc-length fraction t along a polyline. */
const samplePolyline = (pts: Pt[], t: number): { p: Pt; dir: Pt } => {
  const lens = pts.slice(1).map((b, i) => Math.hypot(b.x - pts[i].x, b.y - pts[i].y));
  const total = lens.reduce((a, b) => a + b, 0);
  let d = Math.min(Math.max(t, 0), 0.999) * total;
  for (let i = 0; i < lens.length; i += 1) {
    if (d <= lens[i] || i === lens.length - 1) {
      const a = pts[i];
      const b = pts[i + 1];
      const r = lens[i] === 0 ? 0 : d / lens[i];
      return {
        p: { x: a.x + (b.x - a.x) * r, y: a.y + (b.y - a.y) * r },
        dir: { x: (b.x - a.x) / lens[i], y: (b.y - a.y) / lens[i] },
      };
    }
    d -= lens[i];
  }
  return { p: pts[0], dir: { x: 1, y: 0 } };
};

const alignmentCos = (pts: Pt[], t: number): number => {
  const { p, dir } = samplePolyline(pts, t);
  const gx = ALIGN_GOAL.x - p.x;
  const gy = ALIGN_GOAL.y - p.y;
  const gl = Math.hypot(gx, gy);
  return gl < 1e-6 ? 1 : (gx * dir.x + gy * dir.y) / gl;
};

const IntentAlignmentWidget: React.FC<{ locale: Locale }> = ({ locale }) => {
  const [scene, setScene] = useState<'open' | 'wall'>('wall');
  const [t, setT] = useState(0.08);
  const zh = locale === 'zh';
  const pts = ALIGN_PATHS[scene];
  const { p, dir } = samplePolyline(pts, t);
  const cos = alignmentCos(pts, t);
  const gx = ALIGN_GOAL.x - p.x;
  const gy = ALIGN_GOAL.y - p.y;
  const gl = Math.max(1e-6, Math.hypot(gx, gy));

  const curve = useMemo(() => {
    const out: string[] = [];
    for (let i = 0; i <= 100; i += 1) {
      const tt = i / 100;
      const c = alignmentCos(pts, tt);
      out.push(`${i === 0 ? 'M' : 'L'}${(30 + tt * 240).toFixed(1)},${(105 - c * 75).toFixed(1)}`);
    }
    return out.join(' ');
  }, [pts]);

  const verdict =
    cos > 0.7
      ? zh
        ? '对齐：减法 ≈ 方向'
        : 'ALIGNED'
      : cos > 0
        ? zh
          ? '部分对齐'
          : 'PARTIAL'
        : zh
          ? '反向：只能靠记地图'
          : 'OPPOSED: MEMORIZE MAP';

  return (
    <section className="article-widget" aria-label="Intent alignment">
      <div className="widget-header">
        <span className="widget-title">
          {zh ? 'WIDGET 04 // 意图对齐：INTACT 真正的押注' : 'WIDGET 04 // Intent Alignment: INTACT’s Real Bet'}
        </span>
        <span className={`widget-badge ${cos <= 0 ? 'is-danger' : ''}`}>
          cos = {cos.toFixed(2)}
        </span>
      </div>

      <div className="widget-controls">
        <div className="widget-tabs" role="group" aria-label="Scene">
          {(['open', 'wall'] as const).map((sc) => (
            <button
              key={sc}
              type="button"
              className={`widget-btn ${scene === sc ? 'is-active' : ''}`}
              onClick={() => {
                sfx.tick();
                setScene(sc);
              }}
            >
              {sc === 'open' ? (zh ? '空旷：直线可达' : 'Open: straight path') : zh ? '有墙：必须绕路' : 'Wall: detour needed'}
            </button>
          ))}
        </div>
      </div>

      <label className="widget-slider-label">
        <span>{zh ? `沿专家轨迹的位置 t = ${t.toFixed(2)}` : `Position along expert path t = ${t.toFixed(2)}`}</span>
        <input
          type="range"
          min={0}
          max={0.98}
          step={0.01}
          value={t}
          onChange={(e) => setT(Number(e.target.value))}
          className="widget-slider"
        />
      </label>

      <div className="widget-split widget-split--equal">
        <div className="widget-svg-wrap">
          <svg viewBox="0 0 360 230" className="widget-svg" role="img" aria-label="Flattened latent plane with expert path">
            <text x="14" y="20" fill="var(--muted)" fontSize="10">
              {zh ? '（假设已被拉平的）潜空间' : 'latent plane (assume flattened)'}
            </text>
            {scene === 'wall' && (
              <rect x="174" y="62" width="12" height="158" fill="var(--surface)" stroke="var(--rule)" />
            )}
            <polyline
              points={pts.map((q) => `${q.x},${q.y}`).join(' ')}
              fill="none"
              stroke="var(--rule)"
              strokeWidth="1.6"
              strokeDasharray="4 3"
            />
            {/* goal chord m_goal */}
            <line x1={p.x} y1={p.y} x2={ALIGN_GOAL.x} y2={ALIGN_GOAL.y} stroke="var(--accent)" strokeWidth="1.4" strokeOpacity="0.55" />
            <line
              x1={p.x}
              y1={p.y}
              x2={p.x + (gx / gl) * 46}
              y2={p.y + (gy / gl) * 46}
              stroke="var(--accent)"
              strokeWidth="2.4"
            />
            {/* true next step m_local */}
            <line x1={p.x} y1={p.y} x2={p.x + dir.x * 46} y2={p.y + dir.y * 46} stroke="var(--link)" strokeWidth="2.4" />
            <circle cx={ALIGN_GOAL.x} cy={ALIGN_GOAL.y} r="4.5" fill="var(--ink)" />
            <text x={ALIGN_GOAL.x - 8} y={ALIGN_GOAL.y + 18} fill="var(--ink)" fontSize="11">z_g</text>
            <circle cx={p.x} cy={p.y} r="4.5" fill="var(--ink)" />
            <text x={p.x - 10} y={p.y - 10} fill="var(--ink)" fontSize="11">z_s</text>
            <text x="14" y="214" fill="var(--accent)" fontSize="10">— m_goal = z_g − z_s</text>
            <text x="150" y="214" fill="var(--link)" fontSize="10">— m_local = z_{'{s+1}'} − z_s</text>
          </svg>
        </div>

        <div className="widget-svg-wrap">
          <svg viewBox="0 0 300 210" className="widget-svg" role="img" aria-label="Alignment cosine along the path">
            <text x="20" y="20" fill="var(--muted)" fontSize="10">cos∠(m_goal, m_local) vs t</text>
            <line x1="30" y1="105" x2="270" y2="105" stroke="var(--rule)" strokeWidth="1" strokeDasharray="3 3" />
            <line x1="30" y1="30" x2="30" y2="180" stroke="var(--rule)" strokeWidth="1.2" />
            <text x="24" y="34" textAnchor="end" fill="var(--muted)" fontSize="9">+1</text>
            <text x="24" y="108" textAnchor="end" fill="var(--muted)" fontSize="9">0</text>
            <text x="24" y="182" textAnchor="end" fill="var(--muted)" fontSize="9">−1</text>
            <path d={curve} fill="none" stroke="var(--ochre)" strokeWidth="2" />
            <circle cx={30 + t * 240} cy={105 - cos * 75} r="4.5" fill="var(--accent)" />
            <text x="150" y="200" textAnchor="middle" fill={cos <= 0 ? 'var(--accent)' : 'var(--link)'} fontSize="11" fontWeight="600">
              {verdict}
            </text>
          </svg>
        </div>
      </div>

      <p className="widget-caption">
        {scene === 'open'
          ? zh
            ? '空旷场景里，指向目标的直线就是该走的方向，cos ≡ 1：LOCAL 学到的「位移 → 动作」可以原样迁移给 GOAL，这正是共享同一个 MLP 划算的原因。'
            : 'In open space the straight line to the goal is the right direction (cos ≡ 1), so what LOCAL learns transfers to GOAL for free. This is why sharing one MLP pays off.'
          : zh
            ? '有墙时，起点处指向目标的直线和真实第一步差了 90° 以上，cos 甚至为负。此时 [z_s; m] 里的信息仍然完整（m 唯一确定 z_g），但 MLP 必须靠 z_s 把「这张地图怎么绕」记下来——减法不再提供方向。可测指标：沿轨迹统计这条曲线，看失败样本是否集中在低谷。'
            : 'With a wall, the straight line to the goal and the true first step differ by more than 90°, even going negative. [z_s; m] still holds full information, but the MLP must memorize the detour through z_s; the subtraction no longer supplies direction. Measurable: plot this curve along trajectories and check whether failures cluster in the dip.'}
      </p>
    </section>
  );
};

export const ArticleWidget: React.FC<ArticleWidgetProps> = ({ name, locale }) => {
  switch (name) {
    case 'intent-alignment':
      return <IntentAlignmentWidget locale={locale} />;
    case 'intact-dual-flow':
      return <IntactDualFlowWidget locale={locale} />;
    case 'riemann-chord-lab':
      return <RiemannChordLabWidget locale={locale} />;
    case 'pusht-bch-commutator':
      return <PushtBchCommutatorWidget locale={locale} />;
    default:
      return null;
  }
};
