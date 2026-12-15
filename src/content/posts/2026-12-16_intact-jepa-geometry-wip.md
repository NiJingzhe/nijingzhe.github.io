---
slug: intact-jepa-geometry-wip
title: "[WIP · 未实验猜想] 当「Solved JEPA」刷屏时，用微分几何与群论拆解 INTACT"
titleEn: "[WIP · Unverified Conjecture] Dissecting INTACT via Riemannian Geometry & Lie Groups Amid the 'Solved JEPA' Hype"
date: 2026-12-16
category: AGENTS
tags: [JEPA, INTACT, SADL, WorldModel, Geometry, WIP]
cover: /covers/intact-jepa-geometry-wip.png
coverAlt: Fine-line etching of a wireframe hypersphere with a tangent plane, geodesic arc, and cinnabar chord vector
summary: "围绕浙大博士孙俊涵近期引发热议的「Solved JEPA」声明，在无新论文放出的当下，回看其首个 JEPA 历史工作 INTACT 与后续 SADL，从黎曼切空间、高维测度集中到非交换李群与 BCH 展开做一次未实验的理论拆解与边界猜想。"
summaryEn: "Amid Zhejiang University PhD student Junhan Sun's viral 'Solved JEPA' claim—with no accompanying paper or weights yet—this work-in-progress note dissects his prior JEPA work INTACT (and SADL) through Riemannian tangent spaces, high-dimensional concentration of measure, non-Abelian Lie groups, and BCH expansion."
readTime: 14 min
---

> **[WIP · 理论分析与未实验猜想]** 本文成文时，「Solved JEPA」声明尚无公开的新论文、代码或权重可查；文中所有推导与边界判断均基于作者此前可验证的公开工作（`INTACT` 与 `SADL`）以及微分几何、李群理论的第一性推演，**尚未补跑对应的消融与压力测试实验**。先把这份推演发出来作为阶段性锚点，待后续在 PushT、Reacher 及合成 CAD 轨迹上跑完实证，再在本文原地更新结果。

## 0. 当「Solved JEPA」刷屏时，我们先看什么？

这两天（2026 年 12 月中旬），浙大博士生孙俊涵一条「Solved JEPA」的动态在社区里迅速传开，连 Yann LeCun 也给出了关注和转发。在没有新论文 PDF、没有开源权重、也看不到具体评测表格的窗口期里，单纯围观口号没有任何信息增量。真正可查、可复现的线索，是这位作者此前公开的两项一脉相承的工作：

- **INTACT**（`zju3dv/INTACT-JEPA`）：把传统只能做正向推演的 JEPA 世界模型，改造成在潜空间直接做欧氏减法即可出招的**无搜索逆动力学控制器**；
- **SADL**（*On the Demand-Supply Geometry of Representation Collapse*, `arXiv:2611.21596`）：紧接着针对端到端 ViT 与 Projector 之间隐蔽表征坍缩提出的供需匹配损失。

把这两篇连起来读，会发现里面藏着一个既大胆、又值得用几何与代数工具狠狠拷问的核心押注：**如果动作本质上是世界状态的差量，那在潜空间里直接做一次粗糙的欧氏减法 $\Delta z = y - z_s$，再交给一个 3 层轻量 MLP 解码，究竟凭什么成立？又会在什么地方彻底崩掉？**

## 1. 打破前向-动作鸿沟：INTACT 的「暴力」欧氏减法

传统基于潜空间的世界模型（例如基线 `LeWM`）学会的是**正向动力学** $\hat{z}_{t+1} = F_\omega(z_t, a_t)$：知道「执行动作 $a_t$ 后世界会变成什么样」，但给定一张目标状态图 $z_g$ 时，它无法直接反推出动作。部署时只能依赖极昂贵的在线交叉熵方法（CEM）盲猜搜索：每走一步都要在脑内随机采样高达 `9,000` 条候选动作序列逐一 rollout 打分，单步耗时高达 `1.48 s`。

INTACT 的做法看起来简单得近乎「暴力」：既然训练录像里同时存在画面演化与对应的动作，就把「想要世界发生的变化」直接定义为潜空间里的**欧氏位移向量（Motion Intent）** $m = y - z_s$，然后用一个极轻量的 3 层 MLP 共享动作生成器 $G_\eta$，同时吃下**同构双任务**：

1. **局部物理意图（`LOCAL · attached`）**：$m_s^{\text{local}} = z_{s+1} - z_s$，要求网络反推出刚才实际执行的动作 $a_s$；
2. **全局目标意图（`GOAL · detached`）**：$m_s^{\text{goal}} = \operatorname{sg}(z_g) - z_s$，要求同一个网络直接输出迈向遥远终点的当前步动作。

喂给 $G_\eta$ 的不是裸差值 $m$，而是一个四槽位（4-slot）条件输入语法：

$$
x_s(m) = [\, z_s \,;\, m \,;\, z_s \odot m \,;\, A_\omega(a^-_s) \,]
$$

其中当前状态 $z_s$ 与逐元素乘积交互项 $z_s \odot m$ 是关键的非线性调制桥梁——同样是「向右移动 5 cm」的欧氏差值 $m$，推杆在空旷处悬空时与顶住积木左翼时，会激发出截然不同的接触动作；$A_\omega(a^-_s)$ 则提供历史动作惯性。部署时，**Direct 模式**零搜索一步出招，将单步延迟从 `1.48 s` 压到 `3.9 ms`（约 300 倍提速）；若在高精度场景启用 **Guarded 模式**，也只需在直觉动作邻域采样 `384` 条候选轨迹做轻量复核（省去 `95%` 以上搜索算力），平均成功率即可达到 `96.58%`。

这套架构最精妙也最容易被误读的机关，在于两条分支的**非对称梯度账本**：

| 训练分支 | 意图构造 | ViT（起点 $z_s$） | ViT（目标端 $z_{s+1}$ / $z_g$） | 动作网络 $G_\eta$ 与 $A_\omega$ | 几何与控制分工 |
| --- | --- | --- | --- | --- | --- |
| `LOCAL · attached` | $z_{s+1} - z_s$ | 更新 | **更新**（保留梯度） | 更新 | 真实一步物理因果，雕刻 ViT 底层局部几何，滤除无关背景 |
| `GOAL · detached` | $\operatorname{sg}(z_g) - z_s$ | 更新（微调） | **冻结**（`sg` 截断） | 更新 | 以 $z_g$ 为只读灯塔训练策略泛化，防止长跨度误差扭曲终点坐标 |

为什么 `LOCAL` 不截断 $z_{s+1}$ 不会坍缩，而 `GOAL` 不截断 $z_g$ 就会作弊？因为 $z_{s+1}$ 与 $z_s$ 之间存在严格的单步物理因果，若编码器偷懒把不同 $z_{s+1}$ 压成同一点，逆动力学损失 $\mathcal{L}_{\text{I2A}}$ 会立刻因无法区分动作 $a_s$ 而爆炸；反过来，$z_g$ 隔着多步非线性绕障轨迹，若允许 $a_s$ 的梯度去篡改 $z_g$ 的坐标，模型就会走捷径把遥远终点强行拉近，彻底毁掉已学好的物理流形度量。同时，`GOAL` 分支保留了减号右侧 $z_s$ 的梯度，相当于在固定终点灯塔的前提下，微调当前状态 $z_s$ 的雷达视角，使其暴露出面向长程规划的接触方位信息。

<!-- WIDGET:intact-dual-flow -->

## 2. 端到端 ViT 的隐蔽坍缩：从 BN 零空间到 SADL 供需几何

读到此处很容易产生一个疑问：INTACT 里的 ViT（如 `ViT-Tiny/14`）究竟是冻结的还是可训练的？答案是 **ViT 与 Projector 均从头端到端联合训练**。但恰恰在这里，同组作者在随后的 **SADL** 论文里挖出了一个极具欺骗性的优化断层：**端到端可训练 + 末端正则化（如 `SIGReg`），依然会让 ViT 悄悄死掉。**

原因出在 Projector 里的 `BatchNorm` 制造了一层「虚假繁荣」：

- 训练初期，ViT 输出特征 $H \in \mathbb{R}^{N \times D_H}$ 往往被所有画面共享的公共均值偏置主导，真正反映样本差异的能量只占 `0.01%–5%`；
- Projector 里的 BatchNorm 会自动减去批次均值（放进零空间 Null Space），再把剩下微弱的差异强行拉伸放大，去完美迎合末端的各向同性正则化器 $\mathcal{D}(Z)$；
- 结果是端点 $Z$ 看起来方差饱满、分布漂亮，正则化器根本「看」不到前端 ViT 的退化，不会回传惩罚梯度。ViT 有效秩持续萎缩，Projector 只能靠放大高频噪声凑数，最终导致原版模型跨随机种子存在高达 **50%** 的训练崩溃率（四任务联合训练 1 个 epoch 的平均 Direct 成功率仅 `28.2%`）。

SADL 不改任何网络结构、不增参数，只在训练目标里插入一项直接监督 Encoder 输出 $H$ 的**单向供需匹配损失**：

$$
\mathcal{L} = \mathcal{L}_{\text{task}} + \lambda_D \mathcal{D}(Z) + \lambda_S \mathcal{S}\big(H, \operatorname{sg}(Z)\big)
$$

设 $\tilde{H} = H - \bar{H}$、$\tilde{Z} = Z - \bar{Z}$ 为去均值特征矩阵，需求容量 $q$（只读目标，截断梯度）与供给容量 $k$ 定义为闭合解析式：

$$
q = q_{\text{reg}} \cdot \frac{\Vert \tilde{Z} \Vert_F^2}{\Vert Z \Vert_F^2 + \epsilon}, \qquad k = \min\big(k_{\text{exc}},\, k_{\text{tr}}\big)
$$

其中 $k_{\text{exc}} = \frac{\Vert \tilde{H} \Vert_F^2}{\Vert H \Vert_F^2 + \epsilon}$ 直接揪出公共偏置主导导致的样本能量枯竭，而 $k_{\text{tr}} = \frac{1}{r} \sum_{i=1}^r \rho_i^2(\tilde{H}, \tilde{Z})$ 通过典型相关分析（CCA）度量有多少有效差异真正线性传递到了 $Z$。随后用对数空间的单边铰链损失把供给与需求锁死：

$$
\mathcal{S}\big(H, \operatorname{sg}(Z)\big) = \Big[\log(q + \epsilon) - \log(k + \epsilon)\Big]_+^2
$$

当供给充足（$k \ge q$）时损失严格为零、完全隐身；一旦 $k < q$，梯度绕过 Projector 雅可比直接打在 $H$ 上逼迫 ViT 撑开表征空间。接入 SADL 后，10 个随机种子的崩溃率从 `50%` 降到 `0%`，1 个 epoch 内 ViT 的有效秩（Effective Rank）抬升 `3.4–6.4×`，四任务联合训练 1 epoch 的零搜索 Direct 成功率从 `28.2%` 跃升至 `95.6%`，甚至能把已经坍缩的旧 checkpoint 在 1 个 epoch 内从 `18.9%` 救回 `68.3%`。

## 3. 黎曼几何拷问：弦向量、切空间证明与高维赤道锁定

即便表征不再坍缩，一个更尖锐的几何质疑依然躲不开：当正则化器把表征压到单位超球面 $S^{d-1}$（INTACT + Sphere 四任务平均成功率同样高达 `95.44%`）或紧致各向同性空间时，**欧氏减法 $m_t = z_g - z_t$ 在几何上只是一根穿透流形内部的弦向量（Chord Vector），根本不是沿流形表面行走的测地线切向量。**

### 3.1 严格证明：为何合法瞬时速度必落切空间，而弦向量一般非法

设真实物理状态流形 $\mathcal{M}$ 为 $m$ 维光滑流形，编码复合映射 $\Phi = E_\theta \circ \operatorname{Obs}: \mathcal{M} \to \mathbb{R}^d$（$m \ll d$）给出光滑嵌入子流形 $\mathcal{N} = \Phi(\mathcal{M}) \subset \mathbb{R}^d$。由正则值定理（Regular Value Theorem），在任意合法点 $z_t \in \mathcal{N}$ 的局部邻域 $U$ 内，存在 $d - m$ 个独立的平滑约束函数 $F = (F_1, \dots, F_{d-m}): U \to \mathbb{R}^{d-m}$，其雅可比 $DF(z_t)$ 满行秩，使 $\mathcal{N} \cap U = \{z \in U \mid F(z) = 0\}$。

对任意由合法物理动作驱动的光滑轨迹 $c(\tau) = \Phi(\gamma(\tau)) \subset \mathcal{N}$（满足 $c(0) = z_t$），恒有 $F(c(\tau)) \equiv 0$。在 $\tau = 0$ 处应用链式法则求导：

$$
DF(z_t) \cdot \dot{c}(0) = 0 \implies \langle \nabla F_i(z_t),\, \dot{c}(0) \rangle = 0, \quad \forall i = 1,\dots,d-m
$$

所有约束梯度的张成恰是法空间 $N_{z_t}\mathcal{N}$，于是任意物理合法瞬时速度必严格落在正交补切空间内：

$$
\dot{c}(0) \in (N_{z_t}\mathcal{N})^\perp = T_{z_t}\mathcal{N} \qquad \blacksquare
$$

反之，若速度方向 $v$ 携带任何非零法向分量，则 $F(z_t + \delta\tau \cdot v) = \delta\tau \, DF(z_t) v + O(\delta\tau^2) \neq 0$，一步即冲出合法流形。现在检验单位超球面 $S^{d-1}$（约束 $F(z) = \Vert z \Vert^2 - 1 = 0$，梯度 $DF(z_t) = 2z_t^\top$）上任意两点（夹角 $\theta \in (0, \pi]$）的弦向量 $m_t = z_g - z_t$：

$$
DF(z_t) \cdot m_t = 2z_t^\top(z_g - z_t) = 2\big(\langle z_t, z_g \rangle - \Vert z_t \Vert^2\big) = 2(\cos\theta - 1) < 0 \neq 0 \qquad \blacksquare
$$

只要 $z_g \neq z_t$，弦向量就必然刺入球体内部，它永远不在切空间 $T_{z_t}S^{d-1}$ 中。把 $m_t$ 正交分解到切空间与法空间：

$$
m_\perp = m_t - \langle m_t, z_t \rangle z_t = z_g - \cos\theta \cdot z_t = \sin\theta \cdot u_{\text{tangent}}
$$

这揭示了一个微妙的事实：在标准球面上，只要没有跑到正对面的对跖点（Antipodal point，$\theta = \pi$），弦向量的切向投影方向 $u_{\text{tangent}}$ 与真实最短测地线切方向完全一致，误差仅体现在标量缩放因子 $\sin\theta$ 与法向偏置 $(\cos\theta - 1)z_t$ 上——只要网络同时看见基点 $z_t$ 与弦向量 $m_t$，3 层 MLP 就能隐式充当一个近似对数映射（Learned $\log_{z_t}(z_g)$）：

$$
\log_{z_t}(z_g) = \frac{\arccos(\langle z_t, z_g \rangle)}{\sqrt{1 - \langle z_t, z_g \rangle^2}} \Big(z_g - \langle z_t, z_g \rangle z_t\Big)
$$

### 3.2 为什么 3D 球面会崩，192 维实验却「侥幸存活」？

如果在 3D 单位球面 $S^2$ 上把样本均匀铺满，对跖点附近（$\theta \in [150^\circ, 180^\circ]$）频频出现：$\sin 175^\circ \approx 0.087$，超过 `99%` 的向量能量砸向球心法向，切向控制信噪比瞬间被浮点与激活噪声淹没。

那为什么 SADL 论文 Table 4 的探针显示，正常训练后的表征不是挤在「同一个单侧半球」（基线坍缩时 `cos Z` 高达 `0.42–0.74`），而是零均值铺满高维空间（`cos Z` 严格稳定在 `0.006–0.008`，有效秩 `erank(Z) ≈ 37–54`，常见 `53`），却没有爆发对跖点崩溃？原因在于**高维测度集中（Concentration of Measure）**：

- 在 $d$ 维球面上固定一点随机采样另一点，$\cos\theta$ 近似服从均值 `0`、标准差 $\sigma = 1/\sqrt{d}$ 的分布；
- 3D 球面（$d=3$）上 $\sigma \approx 0.577$，南极帽面积可观；但在 `erank ≈ 53` 的空间里，$\sigma = 1/\sqrt{53} \approx 0.137$；
- 两点夹角超过 $150^\circ$（$\cos\theta < -0.866$）需要偏离均值 **$6.3\sigma$**，概率仅约 $1.5 \times 10^{-10}$；
- 几乎全部表面积都锁死在彼此夹角 $\theta \approx 90^\circ$ 的「高维赤道带」上——此时恰好 $\sin 90^\circ = 1$，切向投影处于最大信噪比区间。

**但这里有一个高维统计保护不了的盲区：**测度集中只保护数据集里的宏观独立分布，保护不了**同一物理系统里的确定性对称轨迹**（例如 `Reacher` 从 $0^\circ$ 旋转到 $180^\circ$）。这类 1D 周期轨迹若在潜空间里被嵌成过原点的圆，对跖点依然可以人为构造出来。INTACT 能绕过去，靠的是端到端任务损失在早期惩罚「$0^\circ$ 与 $180^\circ$ 对跖坍缩」并强行把环掰偏，以及采集策略自带的微弱单向统计偏好。

### 3.3 物理孔洞 ≠ 潜空间孔洞：辨析拓扑割迹与策略分岔

讨论流形拓扑时，必须严格区分两件经常被混为一谈的事：**物理障碍物外观的孔洞，并不自动等于潜空间 $\mathcal{Z}$ 长了一个同胚几何孔洞。** ViT 编码器可以按动作可达性度量去拉伸或压扁像素空间（例如 `TwoRoom` 中间有墙，单门连通在拓扑上同胚于哑铃而非环面）。真正制约「全局弦向量 + 3 层 MLP」的，是两条独立机制：

1. **任务内在策略分岔（割迹 Cut Locus）**：哪怕编码器任意扭曲 $\mathcal{Z}$，只要任务存在绕过障碍物左右两侧的两簇同伦不可约路径，在分水岭两侧输入 $(z_s, z_g)$ 连续微变，最优动作却发生 $-1 \to +1$ 的阶跃跳变。带平滑激活的 3 层 Lipschitz MLP 无法拟合不连续决策边界，只能输出均值（撞向障碍物中心）；就算换用 `GMM` 动作头，无记忆单步重规划也容易在左右两支等长测地线间来回横跳（Mode Oscillation）。
2. **周期状态拓扑嵌入导致的弦退化**：对于旋转关节 $S^1$ 等内蕴周期自由度，若嵌入成闭合环，远距离弦向量仍会穿过环心。

这也直接解释了实验表里一个耐人寻味的数据落差：在拓扑简单的 `Cube`、`Reacher`、`TwoRoom` 上，INTACT 的 Direct 模式高达 `97%–100%`；唯独在需要推动 T 型块绕过非凸凹槽的 `PushT` 上，加上 SADL 后 Direct 成功率依然卡在 **`83%–86%`**——那丢失的 ~15% 长尾失败，正是全局弦向量跨越非凸拓扑分岔时，浅层 MLP 撞上的几何天花板。

<!-- WIDGET:riemann-chord-lab -->

## 4. 代数闭环：g, s, a, z 交换图表与非交换群的边界

从抽象代数再审视一遍：世界状态 $z_t$ 与差量 $\Delta z_t$ **并不属于同一个群**。状态是流形 $\mathcal{M}$ 上的点（两张桌面快照相加毫无物理意义，不满足群封闭性），状态与差量构成的是仿射/群作用下的 <strong>挠子（Torsor）</strong> 结构。

### 4.1 PushT 里的物理群作用与非交换矛盾

把抽象符号落回 `PushT` 桌面：世界状态 $s_t \in \mathcal{M}$ 是蓝色推杆坐标与灰色 T 型块位姿 $(x_{\text{agent}}, y_{\text{agent}}, x_T, y_T, \theta_T)$；物理变换群是推杆平移群与刚体运动群的直积 $G = \mathbb{R}^2_{\text{agent}} \times SE(2)_{\text{block}}$。每一帧里，物理引擎先根据当前状态与摇杆动作 $a_t$ 算出群变换 $g_t = \psi(s_t, a_t) \in G$，再通过群作用给出下一状态 $s_{t+1} = g_t \cdot s_t$。

矛盾随之浮现：物理群 $G$ 是**非交换**的（先推再转 $g_2 \cdot g_1 \neq g_1 \cdot g_2$），而潜空间里的欧氏加法 $(z_0 + \Delta z_1) + \Delta z_2$ 天生**可交换**。INTACT 并没有消灭非交换性，而是通过两条机制把它藏进了局部坐标系里：ViT 编码器学出路径依赖的局部联络与曲率（使不同基点下「向东推 1 cm」的 $\Delta z$ 方向不再平行），再由四槽位里的基点 $z_s$ 与交互项 $z_s \odot \Delta z$ 充当局部度规标架（Local Frame），把可交换的箭头实时翻译回当前接触状态下的非交换控制动作。

### 4.2 反向性质的形式化推导（P1–P3 与 M1–M3）

沿连续时间极限（$\Delta t \to 0$）把前向物理耦合展开，就能严格推出 INTACT 逆动力学可解所依赖的全部隐含前提。

**Step 1（前向一阶微分与复合雅可比）：** 设环境响应在李代数 $\mathfrak{g}$ 中生成瞬时速度 $\xi_t = \tilde{\psi}(s_t, a_t)$，群元素 $g_t = \exp(\xi_t \Delta t)$。群作用 $\rho$ 在 $s_t$ 诱导的基本向量场线性映射为 $\rho'_{s_t}(\xi) := \left.\frac{d}{d\tau}\right|_{\tau=0}\rho(\exp(\tau\xi), s_t)$。经光滑编码 $z = \Phi(s)$ 泰勒展开并对动作 $a_t$ 求偏导，得到位移-动作复合雅可比 $M(s_t)$：

$$
\frac{\partial (\Delta z_t / \Delta t)}{\partial a_t} = \underbrace{J_\Phi(s_t)}_{d \times m} \cdot \underbrace{J_\rho(s_t)}_{m \times \dim G} \cdot \underbrace{J_{\tilde{\psi},a}(s_t)}_{\dim G \times \dim\mathcal{A}} + O(\Delta t) =: M(s_t) + O(\Delta t)
$$

**Step 2（隐函数定理与秩不等式 $\implies$ P2 与 M1）：** 若存在局部光滑逆映射 $a_t = G(z_t, \Delta z_t / \Delta t)$，除 $\Phi$ 必须对因果状态单射（无混叠）外，由隐函数定理必须有 $\operatorname{rank}(M(s_t)) = \dim\mathcal{A}$。应用矩阵乘积秩不等式 $\operatorname{rank}(ABC) \le \min(\operatorname{rank} A, \operatorname{rank} B, \operatorname{rank} C)$：

- $\operatorname{rank}(J_{\tilde{\psi},a}(s_t)) = \dim\mathcal{A}$ 且 $\operatorname{Im}(J_{\tilde{\psi},a}) \cap \ker(J_\rho) = \{0\}$：动作到群变换局部单射，且不能落在当前状态的稳定子代数里（例如推杆在空旷处乱挥不碰积木时，积木位移欠定退化）——即**性质 P2**；
- $\operatorname{rank}(J_\Phi(s_t)|_{\operatorname{Im}(J_\rho J_{\tilde{\psi},a})}) = \dim\mathcal{A}$：$\Phi$ 在可控状态子流形上必须是局部浸入（Local Immersion）——即**性质 M1**。

**Step 3（二阶高斯公式与伪逆条件数 $\implies$ M2 与 M3）：** 有限步长下，弦向量偏离切空间的二阶截断误差由子流形的高斯公式（Gauss's Formula）正交分解决定：

$$
\ddot{z}_t = \underbrace{\nabla_{\dot{z}_t}\dot{z}_t}_{\in T_{z_t}\mathcal{N}} + \underbrace{\mathrm{II}_{z_t}(\dot{z}_t, \dot{z}_t)}_{\in N_{z_t}\mathcal{N}}
$$

其中第二基本形式 $\mathrm{II}_{z_t}$ 度量外蕴弯曲。要让 3 层 MLP 吃下 $\Delta z_t$ 而不被法向误差 $\frac{1}{2}\mathrm{II}_{z_t}(\dot{z}_t,\dot{z}_t)\Delta t^2$ 淹没，必须压低 $\Vert \mathrm{II}_{z_t}\Vert$——即**性质 M2（几何拉平）**。同时局部逆映射的 Moore-Penrose 伪逆算子范数满足：

$$
\Vert M^\dagger(s_t) \Vert_2 = \frac{1}{\sigma_{\min}(M(s_t))} \ge \frac{1}{\sigma_{\min}(J_\Phi(s_t)) \cdot \Vert J_\rho(s_t) J_{\tilde{\psi},a}(s_t) \Vert_2}
$$

若表征发生各向异性坍缩，最小奇异值 $\sigma_{\min}(J_\Phi) \to 0$ 将导致网络所需的 Lipschitz 常数爆炸；SADL 拉高 `erank` 与正交解耦正是为了抬高 $\sigma_{\min}(J_\Phi)$——即**性质 M3**。

**Step 4（BCH / Magnus 多步展开 $\implies$ P1 与 P3）：** 连续执行 $K$ 步微小动作（跨度 $T = K\Delta t$），前提是演化过程中未跨过碰撞接触切换或拓扑相变（**性质 P1**）。此时复合群变换 $g_{\text{total}} = g_K \cdots g_1 = \exp(\Omega(T))$ 服从 Magnus / BCH 展开：

$$
\Omega(T) = \underbrace{\sum_{i=1}^K \xi_i \Delta t}_{O(T) \text{ 线性主项}} + \underbrace{\frac{1}{2}\sum_{1 \le i < j \le K} [\xi_j, \xi_i]\Delta t^2}_{O(T^2) \text{ 非交换李括号项}} + O(T^3)
$$

当 $K=1$（`LOCAL` 分支）时不存在 $i < j$ 的交叉项，李括号 $[\xi_j, \xi_i]$ 严格为零；当 $K \gg 1$（`GOAL` 分支）时，全局弦向量 $z_g - z_t$ 同时混杂了 $O(T^2)$ 级的群非交换顺序误差与外蕴曲率累积项，必须要求跨度可控且无强顺序依赖（**性质 P3**）。

| 分层性质 | 数学约束条件 | 在 INTACT / SADL 中的工程兑现或边界 |
| --- | --- | --- |
| `P1` 光滑无相变 | 群作用 $\rho(g_t, s_t)$ 局部连续可微 | 连续推进成立；碰撞瞬间或拓扑跳变处一阶展开断开 |
| `P2` 动作可辨识 | $\operatorname{rank}(J_{\tilde{\psi},a}) = \dim\mathcal{A}$，避开稳定子 $\ker J_\rho$ | 推杆悬空时退化，需依靠多步与接触上下文消歧 |
| `P3` 小李括号区 | $K=1$ 时 $[\xi_j,\xi_i]=0$；长程 $\Omega(T)$ 顺序弱依赖 | `LOCAL` 严格成立；`GOAL` 在 $180^\circ$ 调头等强顺序任务掉到 ~85% |
| `M1` 局部微分同胚 | $\Phi$ 单射且 $J_\Phi$ 在可控子空间满秩 | 依靠 `LOCAL` 双端梯度 + `SADL` 供需匹配防止坍缩 |
| `M2` 几何拉平 | 压低外蕴曲率 $\Vert \mathrm{II}_{z_t} \Vert$ | `3 层 MLP` 容量受限反向逼迫 `ViT` 展开弯曲流形 |
| `M3` 正交高有效秩 | 抬高 $\sigma_{\min}(J_\Phi)$ 控制 $\Vert M^\dagger \Vert_2$ | `SIGReg` + `SADL` 将 `erank` 拉至 ~53、$\cos Z \approx 0.007$ |

<!-- WIDGET:pusht-bch-commutator -->

## 5. 横向压力测试：为什么 LLM 与 CAD（B-rep）都不吃这一套？

把这套几何框架横向推到另外两个截然不同的领域，边界条件会变得无比清晰。

### 5.1 LLM 表征空间的锥形几何与旋转算子

大语言模型的高维潜空间几乎不买「全局欧氏减法」的账，原因有三层：第一，Softmax 交叉熵天然奖励内积模长膨胀，诱导出**窄锥 / 超球面各向异性几何**——角度编码语义，模长编码词频与置信度，做 $h_2 - h_1$ 减出的往往是词频或长度落差；第二，自回归 Next-Token Prediction 的残差轨迹 $h_{t+1} = h_t + \Delta h_t$ 并非平稳物理流，遇到否定词或作用域闭合符 `}` 时注意力权重会触发脉冲式跨子空间相变；第三，最后一个 Token 位置的隐状态 $h_t$ 是前缀信息的单调有损压缩包而非马尔可夫状态，从 $h_{500}$ 减去 $h_{10}$ 时，90% 的能量都在反映上下文长度堆积。

至于常被拿来类比的 $\text{King} - \text{Man} + \text{Woman} \approx \text{Queen}$ 或激活工程里的 Steering Vectors，在严格的超球面几何下，其本质算子其实是正交旋转群 $SO(d)$ 上的**最小测地线旋转（Givens Rotation）**——之所以不直接学完整的 $d \times d$ 旋转矩阵，是因为 $d=4096$ 时 $SO(4096)$ 多达约 838 万个自由参数极度欠定，而高维正交解耦子空间里，限制在二维平面 $\operatorname{span}(v_1, v_2)$ 内的最小旋转恰与单轴差向量等价。一旦跨出单一低维概念轴，全局减法立刻失效。

### 5.2 CAD World Model：B-rep 拓扑相变与连续几何代理

把视野切到几何内核驱动的 **CAD World Model**（预测建模操作后的几何或反推建模代码），原版 B-rep 更是 INTACT 范式的「地狱级反例」：

- **离散拓扑相变（P1 彻底崩塌）**：做一次 `Fillet(r=2.0)`，半径从 `1.99` 连续走到 `2.01`，可能瞬间吞并一条相邻短边（Edge Collapse），令面数、边数与欧拉示性数离散跳变甚至内核报错；同样是 `Extrude(d=10, Cut)`，多切除 `0.1 mm` 穿破底面，模型亏格（Genus）直接 `+1`；再叠加上臭名昭著的 **Topological Naming Problem（TNP）**，表面上相同的 Face 索引在不同历史树里对应完全不同的几何语义；
- **极端的公共偏置主导**：CAD 多视角渲染或图结构里充斥大量空白背景与重复平面（Planar Faces），`0.5 mm` 的局部倒角在全局视图里只占几个像素。

但这不意味着 JEPA + INTACT + SADL 在 CAD 上毫无用武之地。破局的第一性原理是**让 B-rep 退居幕后充当黑盒执行器与确定性校验器，绝不让神经网络直接预测 B-rep 指针与拓扑图**，而是把状态锚定在**距离保真的连续几何代理**（多视角 `RGB + Depth + Normal` 或 `Neural SDF`——在 SDF 空间里穿孔只是等值面平滑穿过零点）上，再配四块工程补丁：

1. **开启 SADL 与残差放大裁剪**：防止白色背景与大基准面淹没小倒角、盲孔的局部特征秩，辅以当前与目标深度残差热力图做局部 Zoom Crop；
2. **混合动作解码头（Hybrid Action Head）**：先预测离散建模原语与参考边/面选择，再以其为条件用 GMM 或 Flow Matching 预测连续尺寸参数；
3. **滑动窗口子目标（$k \in [2, 6]$ 步）**：避开长程「先抽壳还是先打孔」的不可逆强非交换分岔；
4. **Headless OCCT / CadQuery Guarded 校验**：用模型一步提出 Top-16 候选操作，丢进后台无头几何内核并行试跑，100% 过滤自相交与拓扑报错，再按潜空间距离择优推进。

| 对比维度 | 机器人连续控制（PushT / Reacher） | 大语言模型（LLM NTP） | CAD 世界模型（B-rep 代理） |
| --- | --- | --- | --- |
| 状态与转移性质 | 低维光滑连续流形（局部微分同胚） | 离散组合图 + 注意力相变跳跃 | 参数连续但底层 B-rep 存在离散拓扑相变 |
| 自然几何度量 | 可通过 `SIGReg` / `SADL` 压平为局部欧氏 | Softmax 诱导窄锥 / 超球面角度主导 | 原生 B-rep 不连续；需转为 `SDF` / `Depth+Normal` 代理 |
| 群结构与非交换性 | $SE(2) / SO(2)^n$，单步近似可交换 | 序列上下文单调累积，非马尔可夫 | 操作强不可逆、强非交换（依赖建模历史树） |
| INTACT 范式适配度 | 极高（仅长程非凸绕障需补 Subgoal） | 全局失效（仅限低维单概念 Steering） | 需 `ViT+SADL` + 混合解码 + 滑动子目标 + 内核 Guarded |

## 6. 待做实验清单与原地更新计划（WIP）

以上全部推演目前只停留在白板与公式层。为了验证这些几何猜想不是纸上谈兵的「合理化叙事」，接下来计划在 `zju3dv/INTACT-JEPA` 与 `CadQuery/OCCT` 沙盒上补跑四组可证伪实验，并在跑完后原地更新本文：

1. **显式切空间投影与 $\log_{z_s}(z_g)$ 消融**：对比裸欧氏弦向量 $m = z_g - z_s$、去除法向分量的 $m_{\text{tan}}$ 以及显式超球面测地线对数映射 $\log_{z_s}(z_g)$ 在 `PushT` 与 `Reacher` 长角度跨度下的样本效率与 MLP 收敛速度；
2. **对称 $180^\circ$ 旋转对抗测试**：在人工去偏（严格 `50%` 顺时针 / `50%` 逆时针）的旋转数据集上观测编码器是否仍能打破对跖点对称，以及 `erank`、`cos Z` 随任务自由度增加的演化曲线；
3. **非凸 `PushT` 失败案例的割迹诊断**：把 Direct 模式丢失的 ~15% 轨迹按状态聚类，检验失败是否高度集中于推杆绕过 T 型块凸起时的左右绕行分水岭（Cut Locus）与模式震荡；
4. **合成 CAD 轨迹原型验证**：用无头 CadQuery 生成 `50k` 条多视角 `RGB + Depth + Normal` 增量建模序列，验证 `SADL` 对微小倒角/盲孔有效秩的留存效果，以及 Top-16 内核 `Guarded` 过滤对合法率的实际提升。
