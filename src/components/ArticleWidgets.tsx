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
      goal_no_sg: 'GOAL · no sg (collapse)',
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
            ? 'GOAL 流（sg 阻断）：远端目标 z_g 被 stop-gradient 冻结，仅更新当前状态 z_t；4-slot 交叉特征与 3 层 MLP 需跨多步接触非交换性反推 a_t。'
            : 'GOAL 流（sg 阻断）：o_g 经由 sg 冻结作为固定靶点，避免编码器将 o_t 与 o_g 映射到同一点的平凡坍缩。';
        }
        return envState === 'contact'
          ? 'GOAL flow (sg): z_g is frozen via stop-gradient so only z_t updates; the 4-slot MLP must invert multi-step non-commutative contact dynamics.'
          : 'GOAL flow (sg): z_g acts as a fixed target anchor via sg, preventing trivial E_θ(o_t) ≡ E_θ(o_g) collapse.';
      }
      return zh
        ? '警告：移除 stop-gradient (sg) 后，最小化 ||E_θ(o_g) - E_θ(o_t)|| 存在平凡零解 E_θ(·) ≡ const，表征瞬间坍缩！'
        : 'Warning: Without stop-gradient (sg), minimizing ||E_θ(o_g) - E_θ(o_t)|| admits the trivial collapse E_θ(·) ≡ const!';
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
            ? '梯度状态：无 sg 阻断 → 表征坍缩!'
            : 'Gradients: unblocked → Representation Collapse!',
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
            {isCollapse ? 'z_t ≡ z_g (collapse!)' : '[z_t; m; z_t⊙m; A(a^-)]'}
          </text>

          {/* 4-slot to 3-layer MLP -> a_t */}
          <line x1="482" y1="98" x2="504" y2="98" stroke="var(--soft)" strokeWidth="1.4" markerEnd="url(#arrow-fwd)" />

          <rect x="506" y="74" width="68" height="48" fill="var(--surface)" stroke="var(--ink)" />
          <text x="540" y="95" textAnchor="middle" fill="var(--ink)" fontSize="11.5">MLP G_η</text>
          <text x="540" y="110" textAnchor="middle" fill="var(--muted)" fontSize="9.5">3-layer</text>

          <line x1="574" y1="98" x2="596" y2="98" stroke="var(--accent)" strokeWidth="1.5" markerEnd="url(#arrow-grad)" />
          <text x="616" y="102" textAnchor="middle" fill="var(--accent)" fontSize="13" fontWeight="600">
            {isCollapse ? '0' : 'a_t'}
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
                  ? '对踵奇点 (θ ≈ 180°)：切向驱动 sin θ → 0，弦向量几乎全为法向误差 m^⊥ ≈ -2，无法指明沿哪侧绕行。'
                  : 'Antipodal singularity (θ ≈ 180°): tangential drive sin θ → 0 while normal error hits -2.'
                : zh
                  ? '蓝线为合法切向驱动 m_⊥ = sin θ；红线弦向量 m = z_g - z_s 穿入流形内部，虚线为法向离轨分量 m^⊥。'
                  : 'Blue = tangential drive sin θ; cinnabar chord pierces interior with dashed normal error cos θ - 1.'}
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
                  ? 'd=3 时 cos θ 在 [-1, 1] 上均匀铺开，极点与赤道无分别，极易落入对踵死区。'
                  : 'At d=3, cos θ spreads uniformly across [-1, 1], frequently hitting antipodal dead zones.'
                : zh
                  ? `d_eff=${effDim} 时几乎全部随机采样都锁定在 90° 赤道带（sin 90° = 1），距离 180° 对踵区远达 ${zScoreAntipodal.toFixed(1)}σ。`
                  : `At d_eff=${effDim}, samples lock onto the 90° equator (sin 90° = 1), ${zScoreAntipodal.toFixed(1)}σ away from 180°.`}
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
                x2={startX + avgDirX}
                y2="136"
                stroke="var(--accent)"
                strokeWidth="2.4"
              />
              <circle cx={startX + avgDirX} cy="136" r="3.5" fill="var(--accent)" />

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

            <div className="widget-metrics">
              <div>
                <span className="metric-k">w_L / w_R</span>
                <span className="metric-v">
                  {(wLeft * 100).toFixed(0)}% / {(wRight * 100).toFixed(0)}%
                </span>
              </div>
              <div>
                <span className="metric-k">{zh ? '平均策略' : 'MLP Avg'}</span>
                <span className={`metric-v ${isCollision ? 'is-accent' : 'is-link'}`}>
                  {isCollision
                    ? zh
                      ? '撞墙 (割迹分岔)'
                      : 'CRASH (Cut Locus)'
                    : zh
                      ? '单侧绕行'
                      : 'CLEAR'}
                </span>
              </div>
            </div>

            <p className="widget-caption">
              {isCollision
                ? zh
                  ? '处于障碍正后方（割迹附近）时左右测地线等距；确定性 MSE 回归对双模态求平均，红线直撞障碍物！'
                  : 'On the Cut Locus behind the obstacle, MSE regression averages two opposite geodesics straight into the wall.'
                : zh
                  ? '偏离对称轴后，近侧测地线权重占优，单一连续流即可顺畅绕行。'
                  : 'Off the symmetry axis, one geodesic branch dominates and avoids collision.'}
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
            ? `长时域 K=${horizonK} 下，SE(2) 推与转不可交换导致物理终态显著分裂，但右侧潜空间减法强制交换，产生 O(K²) 曲率漂移。`
            : `Over K=${horizonK}, SE(2) push and rotate diverge into distinct poses while Euclidean subtraction forces commutativity, creating O(K²) drift.`}
      </p>
    </section>
  );
};

export const ArticleWidget: React.FC<ArticleWidgetProps> = ({ name, locale }) => {
  switch (name) {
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
