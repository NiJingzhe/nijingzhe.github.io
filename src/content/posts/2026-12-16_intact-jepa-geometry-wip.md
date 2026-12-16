---
slug: intact-jepa-geometry-wip
title: "[WIP · 未实验猜想] 当「Solved JEPA」刷屏时，用几何与群论重读 INTACT"
titleEn: "[WIP · Unverified Conjecture] Rereading INTACT Through Geometry and Lie Groups Amid the 'Solved JEPA' Hype"
date: 2026-12-16
category: AGENTS
tags: [JEPA, INTACT, SADL, WorldModel, Geometry, CAD, WIP]
cover: /covers/intact-jepa-geometry-wip.png
coverAlt: Fine-line etching of a wireframe hypersphere with a tangent plane, geodesic arc, and cinnabar chord vector
summary: "「Solved JEPA」刷屏但还没有新论文可读，于是回头重读作者此前公开的 INTACT 与 SADL。核心结论：潜空间里那次「欧氏减法」并不丢信息，真正的押注是「潜空间里指向目标的直线 ≈ 第一步该走的方向」。顺着这个押注，从切空间、测度集中、非交换李群一路推到 CAD 与 LLM 的边界。尚未实验。"
summaryEn: "With no new paper behind the 'Solved JEPA' claim yet, this note rereads the author's public INTACT and SADL work. Key point: the latent 'Euclidean subtraction' loses no information; the real bet is that the straight line to the goal in latent space approximates the first action. Following that bet through tangent spaces, concentration of measure and non-Abelian Lie groups, out to CAD and LLMs. Not yet tested."
readTime: 18 min
---

> **[WIP · 理论分析与未实验猜想]** 成文时「Solved JEPA」声明还没有公开的新论文、代码或权重。下文只基于作者此前公开的 `INTACT` 与 `SADL`，加上微分几何与李群的推演。**文中引用的实验数字取自论文阅读笔记，尚待逐条对照原文核实；所有边界判断都还没跑消融。**先发出来作为锚点，实验跑完后原地更新。

## 0. 先说结论

这篇笔记来自一次很长的追问：INTACT 在潜空间里做一次欧氏减法 $m = z_g - z_s$，交给 3 层 MLP 直接出动作——这到底凭什么成立？追问到最后，我觉得值得留下的是三件事：

1. **减法本身不丢信息。** 给定 $z_s$，$[z_s; m]$ 与 $[z_s; z_g]$ 只差一个可逆线性变换，MLP 第一层就能学回去。所以「弦向量不是切向量」这类批评打不中要害，它只影响*好不好学*，不影响*能不能学*。
2. **真正的押注是「意图对齐」。** INTACT 让同一个网络同时吃「下一帧差量」和「目标差量」。这只有在一个条件下才划算：在学到的潜空间里，**指向目标的直线方向与真实第一步的方向大体一致**——也就是潜空间的直线距离近似「还要走多远」。需要绕路的任务正好打破这个条件。
3. **这是一条光滑性谱系。** 机器人连续控制 → CAD（B-rep）→ 自然语言，状态转移的局部光滑性越来越差，「潜空间做几何运算」的假设越来越脆。CAD 的出路不是硬套 INTACT，而是分层：离散操作交给 LLM，连续几何交给代理表征，合法性交给内核。

## 1. 背景：为什么回头读 INTACT

这两天（2026 年 12 月中旬），浙大博士生孙俊涵一条「Solved JEPA」的动态在社区传开。没有新论文、没有权重、没有评测表格的时候，围观口号没有信息增量。可查的线索是作者此前两项一脉相承的公开工作：

- **INTACT**（`zju3dv/INTACT-JEPA`）：把只会正向推演的 JEPA 世界模型，改造成**无搜索的逆动力学控制器**；
- **SADL**（*On the Demand-Supply Geometry of Representation Collapse*, `arXiv:2611.21596`）：针对端到端 ViT 与 Projector 之间隐蔽坍缩的供需匹配损失。

## 2. INTACT 在做什么

传统潜空间世界模型（如基线 `LeWM`）学的是**正向动力学** $\hat{z}_{t+1} = F_\omega(z_t, a_t)$：知道「做了 $a_t$ 世界会变成什么样」，却不能从目标图反推动作。部署只能靠 CEM 搜索：每步采样约 `9,000` 条候选序列逐一 rollout 打分，单步 `1.48 s`。

INTACT 把「想让世界发生的变化」直接写成潜空间位移 $m = y - z_s$，让一个共享的 3 层 MLP $G_\eta$ 同时做两件事：

1. **LOCAL · attached**：$m^{\text{local}}_s = z_{s+1} - z_s$，反推刚才实际执行的 $a_s$——这其实就是一个逆动力学模型；
2. **GOAL · detached**：$m^{\text{goal}}_s = \operatorname{sg}(z_g) - z_s$，用同一个网络输出「朝 $k$ 步之后的目标，现在这一步该怎么走」——本质是 hindsight 重标注的**目标条件行为克隆（GCBC）**。

输入不是裸差值，而是四槽位语法：

$$
x_s(m) = [\, z_s \,;\, m \,;\, z_s \odot m \,;\, A_\omega(a^-_s) \,]
$$

$z_s$ 提供基点，$z_s \odot m$ 让同一个位移在「悬空」和「顶住积木」时触发不同动作，$A_\omega(a^-_s)$ 提供动作惯性。部署时 **Direct** 模式零搜索一步出招，单步约 `3.9 ms`；**Guarded** 模式在直觉动作附近只采样 `384` 条候选复核，平均成功率约 `96.58%`。

两条分支的梯度是**不对称**的，这一点最容易读错：

| 分支 | 意图 | ViT（经 $z_s$） | ViT（经目标端） | $G_\eta$, $A_\omega$ | 角色 |
| --- | --- | --- | --- | --- | --- |
| `LOCAL · attached` | $z_{s+1} - z_s$ | 更新 | **更新** | 更新 | 用一步真实因果雕刻 ViT 的局部几何 |
| `GOAL · detached` | $\operatorname{sg}(z_g) - z_s$ | **也更新** | 截断 | 更新 | 训练「看终点迈第一步」，顺带让 $z_s$ 暴露可规划信息 |

常见误读是「goal 只训策略、local 只训 ViT」。实际上 goal 分支减号右边的 $z_s$ 没有 `sg`，同样会改 ViT。

为什么 local 端可以放开、goal 端要截断？local 端：$z_{s+1}$ 和 $z_s$ 之间有严格的一步因果，编码器若把不同的 $z_{s+1}$ 压到一起，动作就没法区分，损失立刻变大，所以这股梯度只会把编码器往「对动作敏感」的方向推。goal 端：$z_g$ 和当前动作之间隔着多步、常常还绕路，如果让「第一步动作」的损失去改 $z_g$ 的坐标，编码器会为了让这个难映射变好学而**扭曲**终点位置，和 local 分支建立的局部几何打架。注意这里的风险是*扭曲*而不是「坍缩成常数」——坍缩成常数会让动作完全无法预测，反而是损失不允许的。

<!-- WIDGET:intact-dual-flow -->

## 3. SADL：端到端训练也会悄悄坍缩

INTACT 里 ViT（如 `ViT-Tiny/14`）和 Projector **都是从头端到端训练的**，不是冻结的。但 SADL 指出，端到端 + 末端正则（如 `SIGReg`）仍可能让 ViT 悄悄退化：

- 训练早期，ViT 输出 $H$ 被所有画面共享的公共分量主导，样本间差异只占极小比例的能量；
- Projector 里的 `BatchNorm` 减掉批次均值，把剩下的微弱差异放大，正好迎合末端正则 $\mathcal{D}(Z)$；
- 于是 $Z$ 看起来方差饱满，正则器「看不到」ViT 在退化，不回传惩罚。论文报告原版跨种子崩溃率约 **50%**，四任务联合训练 1 epoch 的 Direct 成功率仅 `28.2%`。

SADL 不改结构、不加参数，只加一项直接盯着 $H$ 的单向损失：

$$
\mathcal{L} = \mathcal{L}_{\text{task}} + \lambda_D \mathcal{D}(Z) + \lambda_S \mathcal{S}\big(H, \operatorname{sg}(Z)\big)
$$

需求 $q$ 在 $Z$ 端读出（截断梯度），供给 $k$ 在 $H$ 端量：

$$
q = q_{\text{reg}} \cdot \frac{\Vert \tilde{Z} \Vert_F^2}{\Vert Z \Vert_F^2 + \epsilon}, \qquad k = \min\Big(\frac{\Vert \tilde{H} \Vert_F^2}{\Vert H \Vert_F^2 + \epsilon},\ \frac{1}{r} \sum_{i=1}^r \rho_i^2(\tilde{H}, \tilde{Z})\Big)
$$

前一项揪出「公共偏置主导」，后一项用 CCA 量 $H$ 的差异有多少真正传到了 $Z$。再用对数单边铰链锁住：

$$
\mathcal{S} = \Big[\log(q + \epsilon) - \log(k + \epsilon)\Big]_+^2
$$

供给够时它完全隐身，不够时梯度直接打在 $H$ 上。论文报告：崩溃率 `50% → 0%`，1 epoch 内 ViT 有效秩提升 `3.4–6.4×`，四任务 1 epoch Direct 成功率 `28.2% → 95.6%`。（上面的 $q, k$ 写法来自阅读笔记，细节以原文为准。）

我觉得 SADL 的价值超出 INTACT 本身：**任何「encoder + 带 BN 的 projector + 末端正则」的结构，都应该直接监控 encoder 输出的有效秩**，而不是只看 $Z$。

## 4. 先拆掉一个误会：减法不丢信息

几何上最直觉的批评是：表征若在超球面上，$z_g - z_s$ 是一根穿过球内部的**弦**，不是沿流形走的**切向量**，所以「用减法表示动作」很草率。

这个批评对了一半。弦确实不在切空间里（§5.1 有证明），但 INTACT 从来没有把 $m$ 当成速度去更新状态。它只是把 $m$ 当作**输入**交给一个同时看见 $z_s$ 的网络。而

$$
[\, z_s;\ m \,] = \begin{bmatrix} I & 0 \\ -I & I \end{bmatrix} [\, z_s;\ z_g \,]
$$

是一个可逆线性变换。给定 $z_s$，$m$ 唯一确定 $z_g$，一点信息都没少。就算 $z_g$ 正好在对跖点，$m = -2z_s$ 仍然唯一确定 $z_g$。那里真正的困难是**最优动作本身不唯一**（测地线有无穷多条），和减法无关。

所以要问的不是「减法对不对」，而是减法这个**归纳偏置**买到了什么：

- **共享语法。** local 和 goal 两个分支的输入长得一样，同一个 MLP 才能把 local 学到的「位移 → 动作」迁移到 goal 上。这是 INTACT 真正的设计核心。
- **一个隐含押注。** 迁移要成立，goal 的意图 $z_g - z_s$ 与真实的下一步 $z_{s+1} - z_s$ 在方向上要大体一致。换句话说，**潜空间的直线要近似「可达性」**：离目标的直线方向，大致就是该走的方向。

这个押注在空旷场景里几乎自动成立；一旦任务需要绕路，起点处指向目标的直线方向和真实第一步可以差 90° 以上。这时 MLP 只能靠 $z_s$ 把「这张地图该怎么绕」**死记**下来。下面这张卡片可以直接看到这一点：

<!-- WIDGET:intent-alignment -->

这也给了一个比「弦 vs 切」更可测的指标：沿专家轨迹统计 $\cos\angle(z_g - z_s,\ z_{s+1} - z_s)$。如果 INTACT 的失败样本集中在这个余弦低的区段，就说明瓶颈在意图对齐，而不在几何投影。

## 5. 几何视角：哪些担心成立，哪些不成立

### 5.1 合法速度必在切空间，弦一般不在

设物理状态流形 $\mathcal{M}$ 为 $m$ 维，编码 $\Phi: \mathcal{M} \to \mathbb{R}^d$ 是光滑嵌入，像为 $\mathcal{N} = \Phi(\mathcal{M})$。由正则值定理，在 $z_t$ 附近存在 $d - m$ 个独立约束 $F(z) = 0$ 刻画 $\mathcal{N}$。对任意合法轨迹 $c(\tau) \subset \mathcal{N}$，$F(c(\tau)) \equiv 0$，求导得

$$
DF(z_t)\, \dot{c}(0) = 0 \implies \dot{c}(0) \in T_{z_t}\mathcal{N}.
$$

单位球 $F(z) = \Vert z \Vert^2 - 1$ 上，弦 $m = z_g - z_t$ 满足 $DF(z_t)\, m = 2(\cos\theta - 1) < 0$，只要 $z_g \ne z_t$ 就带法向分量。它的切向投影是

$$
m_\perp = z_g - \cos\theta \, z_t = \sin\theta \cdot u_{\text{tangent}},
$$

方向恰好是测地线方向（$\theta < \pi$ 时），只差一个 $\sin\theta$ 缩放。所以 MLP 要学的只是一个标量修正加去掉法向分量，类似一个学出来的 $\log_{z_t}(z_g)$。结合 §4：这是「好不好学」的问题，不是「能不能学」的问题。

### 5.2 测度集中：保护的是 batch，不是单个任务

SADL 的探针显示，正常训练后 $\cos Z \approx 0.006\text{–}0.008$、$\operatorname{erank}(Z) \approx 37\text{–}54$。高维球面上随机两点的 $\cos\theta$ 标准差约 $1/\sqrt{d}$，在 $d_{\text{eff}} \approx 53$ 时约 `0.137`，随机撞上对跖点的概率小到可以忽略。

但这个论证有一个容易被跳过的漏洞：**$\cos Z$ 是在一个 batch（很可能混着多个任务、多条轨迹）上统计的。**单个任务的状态落在一个很低维的流形上——`PushT` 的物理状态只有约 5 个自由度——这个流形内部的两两夹角，并不受「192 维近似正交」的保护。周期自由度（`Reacher` 的关节是 $S^1$）在潜空间里就可能嵌成一个闭环，环上相对的两点依然可以接近对跖。

所以「高维救了它」只说明了不同样本不会挤成一团（防坍缩），不能说明单个任务内部不会出现大角度。后者要么靠训练损失把环掰开，要么根本没被证明。验证方式也很直接：**按任务分开统计轨迹内夹角分布**，而不是看全 batch 的平均余弦。

### 5.3 物理孔洞不等于潜空间孔洞，但分岔是抹不掉的

物理场景里有障碍物，不代表潜空间也长出一个同样的洞——编码器是非线性的，可以任意拉伸、压扁。真正抹不掉的是**任务本身的策略分岔**：如果从 A 到 B 存在左绕、右绕两簇不可互相形变的路径，那在分界线（割迹）两侧，输入连续变化，最优第一步却会跳变。无论编码器怎么扭曲 $\mathcal{Z}$，这个跳变都在 $(z_s, z_g) \mapsto a$ 这个函数里。

这里也要修正一个常见说法：INTACT 的动作头是 GMM，**不会**像 MSE 回归那样把左右两个模式平均成「直撞障碍」。它的失败方式更可能是**重规划时在两个模式之间来回切换**，因为单步策略没有「我已经选了左边」的记忆。

至于论文里 `PushT` 的 Direct 成功率（约 `83%–86%`）明显低于 `Cube`/`Reacher`/`TwoRoom`（`97%–100%`），把这 ~15% 全部归因于割迹分岔只是**一个假设**。同样说得通的还有：演示数据本身多峰、接触切换处的不可微、T 型块需要精细旋转对齐。这正是 §8 实验 3 要分清楚的。

<!-- WIDGET:riemann-chord-lab -->

## 6. 代数视角：非交换性藏到了哪里

### 6.1 状态不是群，差量也不在同一个群里

群是「变换」的集合，不是「点」的集合。两张桌面快照相加没有意义，所以状态 $z$ 不构成群。在平坦欧氏空间里，状态和差量构成一个 torsor（类似「时刻」和「时长」）；在球面上连这个结构都没有，真正作用在球面上的群是 $SO(d)$。

落到 `PushT`：状态 $s = (x_{\text{agent}}, y_{\text{agent}}, x_T, y_T, \theta_T)$；物理变换群是推杆平移与 T 块刚体运动的直积 $G = \mathbb{R}^2 \times SE(2)$。每一帧，物理引擎先由当前状态与动作算出群元素 $g_t = \psi(s_t, a_t)$，再作用得到 $s_{t+1} = g_t \cdot s_t$。注意 $\psi$ 依赖 $s_t$：同样「向东 5 mm」，悬空时 T 块不动，顶住左翼时 T 块平移加旋转。

### 6.2 非交换性去哪了

$SE(2)$ 不可交换（先推后转 ≠ 先转后推），潜空间加法却可交换。INTACT 并没有消掉非交换性，而是把它从「乘法顺序」挪到了**「位移随基点变化」**：同一个物理动作在不同 $z_s$ 处产生的 $\Delta z$ 不平行。这正是解码器必须看 $z_s$ 和 $z_s \odot m$ 的原因——如果只写 $a = \text{MLP}(\Delta z)$，就等于假设潜空间位移与位置无关，`PushT` 会立刻崩。

### 6.3 两个缺一不可的光滑性条件

把链条写成 $\Delta z_t = \Phi(\psi(s_t, a_t) \cdot s_t) - \Phi(s_t)$，一阶展开得到位移对动作的复合雅可比：

$$
\frac{\partial (\Delta z_t / \Delta t)}{\partial a_t} \approx \underbrace{J_\Phi(s_t)}_{\text{编码}} \cdot \underbrace{J_\rho(s_t)\, J_{\tilde\psi, a}(s_t)}_{\text{物理}} =: M(s_t).
$$

局部逆动力学可解，需要 $M(s_t)$ 满列秩。拆开看是两个独立条件：

| 条件 | 含义 | 违反时 |
| --- | --- | --- |
| **静态：编码局部微分同胚** | $\Phi$ 对因果状态单射，$J_\Phi$ 在可控子空间上满秩 | 表征坍缩或折叠，$\Delta z$ 丢方向——SADL 要修的就是这个 |
| **动态：物理转移局部光滑** | $\psi, \rho$ 在当前状态附近可微，动作能改变状态 | 接触切换、B-rep 拓扑跳变、推杆悬空「推空气」——编码器再好也没用 |

还有一处要更正：常见推导会写 $\Vert M^\dagger \Vert \ge 1 / \big(\sigma_{\min}(J_\Phi) \cdot \Vert J_\rho J_{\tilde\psi,a} \Vert\big)$，并据此说「SADL 拉高有效秩就是在抬高 $\sigma_{\min}(J_\Phi)$」。这个不等式一般**不成立**（$J_\Phi$ 在可控方向上可以很大，而在别的方向上很小）。正确的量是 **$J_\Phi$ 限制在可控子空间上**的最小奇异值：$\sigma_{\min}(M) \ge \sigma_{\min}\big(J_\Phi|_{\operatorname{Im} B}\big)\, \sigma_{\min}(B)$，其中 $B = J_\rho J_{\tilde\psi,a}$。而 batch 上的 `erank(Z)` 只是它的一个**间接**代理，不能画等号。

### 6.4 BCH：local 近似可交换，goal 累积交换子

$K$ 步小动作复合 $g_K \cdots g_1 = \exp(\Omega)$，由 BCH / Magnus 展开：

$$
\Omega = \sum_{i} \xi_i \Delta t + \frac{1}{2}\sum_{i < j} [\xi_j, \xi_i]\, \Delta t^2 + \cdots
$$

$K = 1$ 时没有跨步交换子，误差是步内的高阶小量；$K$ 大时交换子项按 $O(K^2 \Delta t^2)$ 累积。但别过度解读：goal 分支是监督学习，它并不要求 $z_g - z_s$ 等于 $\Omega$ 的像，只要求 $(z_s, z_g) \mapsto a_s$ 是一个浅层网络学得动的函数。BCH 告诉我们的是：**任务越依赖操作顺序，这个函数离「减法 + 小修正」越远**，于是回到 §4 的意图对齐问题。

<!-- WIDGET:pusht-bch-commutator -->

## 7. 光滑性谱系：机器人 → CAD → 语言

把 §6.3 的两个条件当尺子，横向量三个领域：

| | 机器人连续控制 | CAD（B-rep） | 自然语言 |
| --- | --- | --- | --- |
| 动态转移 | 连续、局部光滑（接触处例外） | 参数连续，但拓扑会跳（倒角吞边、穿孔亏格 `+1`） | 离散 token，改一个词语义可以翻转 |
| 静态插值 | 两状态之间插值仍是合法状态 | B-rep 图之间插值无意义；SDF/深度图可以 | 两句话之间插值几乎不对应任何句子 |
| 「潜空间做减法」 | 适合（长程绕路需补子目标） | 直接套用会崩 | 只在低维单概念子空间成立（steering vector） |

### 7.1 CAD：分层，而不是硬套

B-rep 上的建模操作（Sketch → Extrude → Fillet → Boolean）是离散、强非交换、带长程引用（拓扑命名问题）的符号系统，它在结构上更像**写程序**，天然是 LLM 的主场。纯 LLM 的短板则是**空间盲**：语法对，几何差 5 mm、一拉伸就自相交。

合理的分工是：

- **LLM / VLM**：选建模原语、定操作顺序、生成参数化代码；
- **连续几何代理**（多视角 `RGB + Depth + Normal`、SDF 等，配 SADL 防止小倒角被背景淹没）：告诉模型「哪里多了料、哪里少了孔」，可以借 INTACT 的思路做局部参数修正或候选排序；
- **CAD 内核**（headless OCCT / CadQuery）：执行、报错、渲染回传，充当 INTACT Guarded 模式里那个零成本校验器。

用 CAD 引擎可以无限合成 `(几何, 操作, 几何')` 轨迹，这是机器人领域没有的数据优势。但训练 goal 分支时要用短窗口子目标（如未来 2–6 步），因为「先抽壳还是先打孔」这类顺序分岔正是 §4 意图对齐最先失效的地方。

### 7.2 欧拉算子能不能救 B-rep？

欧拉算子（MEV、MEF、KEMR……）把拓扑变化拆成原子、局部、可逆的步骤，每步守恒 $V - E + F - R = 2(S - G)$，构成一个**广群（groupoid）**——每个操作都有逆，但只在特定上下文里可用。它把 B-rep 从「不可预测的拓扑灾难」变成了「规整的离散状态机」，单步变化有界。

但它仍然是离散的：没有「0.01 次 MEV」，也就没有切空间。要得到连续表征，必须给新边、新面附上连续尺度（长度从 0 长到 $L$），这等于把几何请回来，得到的是一个**分层流形（stratified manifold）**：每一层内部光滑，层与层之间就是拓扑跳变。比较现实的用法是把欧拉算子当作 LLM 的底层微指令集，保证每一步拓扑合法。

## 8. 反过来：能不能从 LLM 里抠出一块光滑的几何子空间？

最理想的情况是：文本本身就带着良好的几何信息——在 LLM 残差流里存在一个低维子空间，它像 JEPA 潜空间一样连续光滑，在里面做几何运算能直接对应到生成结果的变化（steering）。

不训练整个模型也可以先验证这件事，按成本从低到高：

1. **探测（只读）**：用参数化 CAD 变体（同一零件连续改尺寸、位置、角度）喂冻结模型，逐层做 linear probe / CCA / Procrustes，看几何信息集中在哪一层、有效秩多高、插值是否平滑。几分钟就能出结果。
2. **DAS（可写）**：只训练一个正交旋转 $R$，用交换干预（把样本 A 的子空间换成样本 B 的，要求输出变成 B 的代码）逼出**因果**子空间，而不只是相关子空间。
3. **LoReFT**：更轻量的低秩版本，天然适合「外部连续信号 → 内部子空间 steering」。
4. **SAE**：如果几何特征是叠加态，先用稀疏自编码器拆成单义特征再看。

这里最大的坑是**可读 ≠ 可写**：探测准确率 99% 的方向，加回残差流后模型可能完全无视。另一条铁律是：冻结模型只能「解锁」它已经学到的几何，如果第 1 步探测就很差，旋转矩阵救不回来。

## 9. 待做实验（可证伪）

1. **意图对齐诊断**：在 `PushT` 上沿轨迹统计 $\cos\angle(z_g - z_s,\ z_{s+1} - z_s)$，检验 Direct 模式失败是否集中在低余弦区段（§4）。
2. **单任务夹角分布**：按任务分开统计轨迹内两两夹角，对比全 batch 的 $\cos Z$；对 `Reacher` 检查周期关节是否被嵌成闭环（§5.2）。
3. **PushT 失败归因**：把失败轨迹按状态聚类，区分割迹附近的模式切换、接触切换、演示多峰三种来源（§5.3）。
4. **输入参数化消融**：裸弦 $m$、切向投影 $m_\perp$、显式 $\log_{z_s}(z_g)$、直接拼接 $[z_s; z_g]$ 四种输入，比较样本效率——如果 §4 是对的，前四种在大数据下应趋同，差别只在小数据区。
5. **CAD 原型**：CadQuery 合成多视角增量建模序列，验证 SADL 对小倒角/盲孔有效秩的保留，以及 Top-K 内核校验对合法率的提升。
6. **LLM 几何子空间探测**：在一个强代码模型上逐层 probe 参数化 CAD 变体，再决定是否上 DAS（§8）。
