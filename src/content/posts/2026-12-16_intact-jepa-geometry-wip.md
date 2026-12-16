---
slug: intact-jepa-geometry-wip
title: "[WIP · 未实验猜想] 当「Solved JEPA」刷屏时，INTACT 的那次减法到底在押注什么"
titleEn: "[WIP · Unverified Conjecture] Amid the 'Solved JEPA' Hype: What Is INTACT's Latent Subtraction Really Betting On?"
date: 2026-12-16
category: AGENTS
tags: [JEPA, INTACT, SADL, WorldModel, Geometry, CAD, WIP]
cover: /covers/intact-jepa-geometry-wip.png
coverAlt: Fine-line etching of a wireframe hypersphere with a tangent plane, geodesic arc, and cinnabar chord vector
summary: "「Solved JEPA」刷屏但还没有新论文可读，于是回头重读作者此前的 INTACT 与 SADL。潜空间里那次欧氏减法并不丢信息，它真正的押注是「指向目标的直线 ≈ 第一步该走的方向」。全文围绕这个押注展开：它需要什么条件、在哪里失效、往 CAD 和 LLM 推会怎样。尚未实验。"
summaryEn: "With no new paper behind the 'Solved JEPA' claim yet, this note rereads INTACT and SADL. The latent subtraction loses no information; its real bet is that the straight line to the goal approximates the first action. The whole note follows that bet: what it requires, where it breaks, and what happens when pushed to CAD and LLMs. Not yet tested."
readTime: 18 min
---

> **[WIP · 理论分析与未实验猜想]** 成文时「Solved JEPA」声明还没有公开的新论文、代码或权重。下文只基于作者此前公开的 `INTACT` 与 `SADL`，加上微分几何与李群的推演。**文中引用的实验数字取自论文阅读笔记，尚待逐条对照原文核实；所有边界判断都还没跑消融。**先发出来作为锚点，实验跑完后原地更新。

## 1. 一个问题

这两天（2026 年 12 月中旬），浙大博士生孙俊涵一条「Solved JEPA」的动态在社区传开。没有新论文、没有权重、没有评测表格的时候，围观口号没有信息增量。可查的线索是作者此前两项一脉相承的公开工作：

- **INTACT**（`zju3dv/INTACT-JEPA`）：把只会正向推演的 JEPA 世界模型，改造成**无搜索的逆动力学控制器**；
- **SADL**（*On the Demand-Supply Geometry of Representation Collapse*, `arXiv:2611.21596`）：针对端到端 ViT 与 Projector 之间隐蔽坍缩的供需匹配损失。

读 INTACT 时绕不开一个问题：**它在潜空间里做一次欧氏减法 $m = z_g - z_s$，交给一个 3 层 MLP 直接出动作——这凭什么成立？**

这篇笔记就围绕这一个问题展开。先说我的答案：

1. 减法本身**不丢信息**，所以「弦不是切向量」这类几何批评打不中要害；
2. 它真正押注的是**意图对齐**：在学到的潜空间里，指向目标的直线方向大致就是第一步该走的方向；
3. 这个押注需要一个**静态条件**（编码器局部微分同胚，SADL 修的就是它）和一个**动态条件**（物理转移局部光滑）；它会在**绕路、分岔、顺序依赖**三种地方失效；
4. 沿「状态转移有多光滑」这把尺子往外推，机器人 → CAD → 语言，押注越来越脆。

## 2. INTACT：最少需要知道的部分

传统潜空间世界模型（如基线 `LeWM`）学的是**正向动力学** $\hat{z}_{t+1} = F_\omega(z_t, a_t)$：知道「做了 $a_t$ 世界会变成什么样」，却不能从目标图反推动作。部署只能靠 CEM 搜索：每步采样约 `9,000` 条候选序列逐一 rollout 打分，单步 `1.48 s`。

INTACT 让一个共享的 3 层 MLP $G_\eta$ 同时做两件事：

1. **LOCAL · attached**：输入 $z_{s+1} - z_s$，反推刚才实际执行的 $a_s$——一个逆动力学模型；
2. **GOAL · detached**：输入 $\operatorname{sg}(z_g) - z_s$，输出「朝 $k$ 步后的目标，现在这一步怎么走」——本质是 hindsight 重标注的**目标条件行为克隆（GCBC）**。

输入是四槽位语法：

$$
x_s(m) = [\, z_s \,;\, m \,;\, z_s \odot m \,;\, A_\omega(a^-_s) \,]
$$

$z_s$ 提供基点，$z_s \odot m$ 让同一个位移在「悬空」和「顶住积木」时触发不同动作，$A_\omega(a^-_s)$ 提供动作惯性。部署时 **Direct** 模式零搜索一步出招，单步约 `3.9 ms`；**Guarded** 模式在直觉动作附近只采样 `384` 条候选复核，平均成功率约 `96.58%`。ViT 与 Projector 都是**从头端到端训练**的，不是冻结的。

两条分支的梯度**不对称**：

| 分支 | 意图 | ViT（经 $z_s$） | ViT（经目标端） | $G_\eta$, $A_\omega$ | 角色 |
| --- | --- | --- | --- | --- | --- |
| `LOCAL · attached` | $z_{s+1} - z_s$ | 更新 | **更新** | 更新 | 用一步真实因果雕刻 ViT 的局部几何 |
| `GOAL · detached` | $\operatorname{sg}(z_g) - z_s$ | **也更新** | 截断 | 更新 | 训练「看终点迈第一步」，顺带让 $z_s$ 暴露可规划信息 |

常见误读是「goal 只训策略、local 只训 ViT」。实际上 goal 分支减号右边的 $z_s$ 没有 `sg`，同样会改 ViT。

为什么 local 端放开、goal 端截断？$z_{s+1}$ 和 $z_s$ 之间是严格的一步因果：编码器若把不同的 $z_{s+1}$ 压到一起，动作就无法区分，损失立刻变大，所以这股梯度只会把编码器推向「对动作敏感」。$z_g$ 则隔着多步、常常还绕路，如果让第一步动作的损失去改 $z_g$ 的坐标，编码器会为了让这个难映射好学而**扭曲**终点位置，和 local 建立的局部几何打架。注意风险是*扭曲*，不是「坍缩成常数」——坍缩成常数会让动作完全无法预测，反而是损失不允许的。

<!-- WIDGET:intact-dual-flow -->

## 3. 换个问法：减法不丢信息，那它押注的是什么？

几何上最直觉的批评是：表征若在超球面上，$z_g - z_s$ 是一根穿过球内部的**弦**，不是沿流形走的**切向量**（附录 A 有证明），所以「用减法表示动作」很草率。

但 INTACT 从来没有把 $m$ 当作速度去更新状态，它只是把 $m$ 当作**输入**，交给一个同时看见 $z_s$ 的网络。而

$$
[\, z_s;\ m \,] = \begin{bmatrix} I & 0 \\ -I & I \end{bmatrix} [\, z_s;\ z_g \,]
$$

是一个可逆线性变换。给定 $z_s$，$m$ 唯一确定 $z_g$，一点信息都没少；MLP 第一层就能把它学回去。即使 $z_g$ 正好在对跖点，$m = -2z_s$ 仍唯一确定 $z_g$——那里真正的困难是**最优动作本身不唯一**（测地线有无穷多条），和减法无关。在球面上，弦的切向投影 $m_\perp = \sin\theta \cdot u_{\text{tangent}}$ 甚至恰好指向测地线方向，MLP 只需学一个标量修正并去掉法向分量。

所以「减法对不对」问错了。该问的是：**减法这个归纳偏置买到了什么？**

- **共享语法。** local 和 goal 两个分支的输入长得一样，同一个 MLP 才能把 local 学到的「位移 → 动作」迁移给 goal。这是 INTACT 真正的设计核心。
- **一个隐含押注。** 迁移要划算，goal 的意图 $z_g - z_s$ 与真实下一步 $z_{s+1} - z_s$ 在方向上就要大体一致。换句话说，**潜空间的直线要近似可达性**：离目标的直线方向，大致就是该走的方向。

空旷场景里这个押注几乎自动成立。一旦需要绕路，起点处指向目标的直线和真实第一步可以差 90° 以上，MLP 只能靠 $z_s$ 把「这张地图该怎么绕」**死记**下来：

<!-- WIDGET:intent-alignment -->

这也给了一个比「弦 vs 切」更可测的指标：沿专家轨迹统计 $\cos\angle(z_g - z_s,\ z_{s+1} - z_s)$。如果失败样本集中在余弦低的区段，瓶颈就在意图对齐，而不在几何投影。

## 4. 押注成立需要什么：一静一动两个条件

就算只看 local 分支，「从 $\Delta z$ 反推 $a$」也不是免费的。把链条写成 $\Delta z_t = \Phi(\psi(s_t, a_t) \cdot s_t) - \Phi(s_t)$（$\Phi$ 是观测加编码，$\psi$ 把动作变成物理变换），一阶展开得到位移对动作的复合雅可比：

$$
\frac{\partial (\Delta z_t / \Delta t)}{\partial a_t} \approx \underbrace{J_\Phi(s_t)}_{\text{编码}} \cdot \underbrace{J_\rho(s_t)\, J_{\tilde\psi, a}(s_t)}_{\text{物理}} =: M(s_t).
$$

局部逆动力学可解，要求 $M(s_t)$ 满列秩（附录 B 给推导）。拆开就是两个独立条件，缺一不可：

| 条件 | 含义 | 违反时 |
| --- | --- | --- |
| **静态：编码局部微分同胚** | $\Phi$ 对因果状态单射，$J_\Phi$ 在可控子空间上满秩 | 表征坍缩或折叠，$\Delta z$ 丢方向 |
| **动态：物理转移局部光滑** | 转移在当前状态附近可微，且动作确实能改变状态 | 接触切换、拓扑跳变、推杆悬空「推空气」——编码器再好也没用 |

这里的「微分同胚」是对**剥离了无关观测之后的因果状态**而言的：JEPA 故意把光照、背景这类不可预测的像素丢掉（多对一），但对积木位姿这类因果变量必须保持一一对应且光滑。

### 4.1 静态条件的隐蔽破坏者：BN 背后的坍缩（SADL）

端到端训练 + 末端正则（如 `SIGReg`）看起来已经保证了静态条件，SADL 指出并没有：

- 训练早期，ViT 输出 $H$ 被所有画面共享的公共分量主导，样本差异只占极小能量；
- Projector 里的 `BatchNorm` 减掉批次均值，把剩下的微弱差异放大，正好迎合末端正则 $\mathcal{D}(Z)$；
- 于是 $Z$ 看起来方差饱满，正则器「看不到」ViT 在退化。论文报告原版跨种子崩溃率约 **50%**，四任务联合训练 1 epoch 的 Direct 成功率仅 `28.2%`。

用本文的语言说：$J_\Phi$ 在悄悄降秩，而监控指标挂错了地方。SADL 不改结构、不加参数，只加一项直接盯着 $H$ 的单向损失：

$$
\mathcal{L} = \mathcal{L}_{\text{task}} + \lambda_D \mathcal{D}(Z) + \lambda_S \Big[\log(q + \epsilon) - \log(k + \epsilon)\Big]_+^2
$$

需求 $q$ 在 $Z$ 端读出（截断梯度），供给 $k$ 在 $H$ 端量：

$$
q = q_{\text{reg}} \cdot \frac{\Vert \tilde{Z} \Vert_F^2}{\Vert Z \Vert_F^2 + \epsilon}, \qquad k = \min\Big(\frac{\Vert \tilde{H} \Vert_F^2}{\Vert H \Vert_F^2 + \epsilon},\ \frac{1}{r} \sum_{i=1}^r \rho_i^2(\tilde{H}, \tilde{Z})\Big)
$$

前一项揪出「公共偏置主导」，后一项用 CCA 量 $H$ 的差异有多少真正传到了 $Z$。供给够时它完全隐身，不够时梯度直接打在 $H$ 上。论文报告：崩溃率 `50% → 0%`，1 epoch 内 ViT 有效秩提升 `3.4–6.4×`，四任务 1 epoch Direct 成功率 `28.2% → 95.6%`。（$q, k$ 的写法来自阅读笔记，细节以原文为准。）

SADL 的价值超出 INTACT：**任何「encoder + 带 BN 的 projector + 末端正则」的结构，都应该直接监控 encoder 输出的有效秩**，而不是只看 $Z$。

但要小心别画等号：batch 上的 `erank(Z)` 只是静态条件的**间接**代理。真正决定逆映射好不好学的，是 $J_\Phi$ **限制在可控子空间上**的最小奇异值（附录 B）。

### 4.2 动态条件：编码器修不了的部分

即使编码完美，如果物理转移在当前状态附近不可微，切向量根本不存在。`PushT` 里推杆从「差 0.1 mm 悬空」到「刚碰到积木」就是一个折角；推杆在空处乱挥时积木不动，从状态差反推动作直接欠定。这类问题只能靠更多上下文（历史动作 $A_\omega(a^-_s)$、多步信息）或者换状态表示来解决，加正则没有用。§6 会看到，这个条件正是 CAD 和语言最先崩掉的地方。

## 5. 押注在哪里失效

### 5.1 需要绕路：意图不对齐

即 §3 的卡片 04。直线方向与第一步方向的夹角越大，MLP 越要靠 $z_s$ 记地图。小地图记得住，动态复杂的迷宫就到容量上限了。

### 5.2 需要选边：割迹与模式翻转

物理场景里有障碍物，不代表潜空间也长出一个同样的洞——编码器可以任意拉伸、压扁。但**任务本身的策略分岔**是抹不掉的：如果从 A 到 B 有左绕、右绕两簇不可互相形变的路径，在分界线（割迹）两侧，输入连续变化，最优第一步却会跳变。不管编码器怎么扭曲 $\mathcal{Z}$，这个跳变都在 $(z_s, z_g) \mapsto a$ 这个函数里。

常被引用的失败方式是「MSE 把左右平均掉、直撞障碍」，但 INTACT 用的是 GMM 动作头，不会平均。它更可能的失败是**每次重规划在两个模式之间翻转**，因为单步策略没有「我已经选了左边」的记忆。

### 5.3 顺序要紧：非交换性

`PushT` 的物理变换群是推杆平移与 T 块刚体运动的直积 $G = \mathbb{R}^2 \times SE(2)$，每帧由 $g_t = \psi(s_t, a_t)$ 生成、经 $s_{t+1} = g_t \cdot s_t$ 作用。$SE(2)$ 不可交换（先推后转 ≠ 先转后推），潜空间加法却可交换。

INTACT 没有消掉非交换性，而是把它从「乘法顺序」挪到了**「位移随基点变化」**：同一个物理动作在不同 $z_s$ 处产生的 $\Delta z$ 不平行。这就是解码器必须看 $z_s$ 和 $z_s \odot m$ 的原因——只写 $a = \text{MLP}(\Delta z)$ 等于假设位移与位置无关，`PushT` 会立刻崩。

local 分支一步之内交换子只是高阶小量；goal 分支跨 $K$ 步，BCH 展开里的交换子按 $O(K^2)$ 累积（附录 C）。goal 分支是监督学习，并不要求 $z_g - z_s$ 等于真实变换的像，但**顺序越要紧，$(z_s, z_g) \mapsto a$ 离「减法 + 小修正」就越远**——又回到了意图对齐。

<!-- WIDGET:pusht-bch-commutator -->

### 5.4 一个不成立的安慰：「高维会救它」

SADL 的探针显示，正常训练后 $\cos Z \approx 0.006\text{–}0.008$、$\operatorname{erank}(Z) \approx 37\text{–}54$。高维球面上随机两点的 $\cos\theta$ 标准差约 $1/\sqrt{d}$，$d_{\text{eff}} \approx 53$ 时随机撞上对跖点的概率可以忽略。于是常有人说：大角度、对跖点不会出现。

漏洞在于 $\cos Z$ 是在一个 batch（混着多任务、多条轨迹）上统计的。**单个任务的状态落在一个很低维的流形上**——`PushT` 物理状态只有约 5 个自由度——这个流形内部的两两夹角不受「192 维近似正交」保护。周期自由度（`Reacher` 的关节是 $S^1$）还可能被嵌成闭环，环上相对两点依然接近对跖。高维只保证了「不同样本不挤成一团」，不保证「单个任务里没有大角度」。

### 5.5 回到数据：PushT 的 ~15%

论文里 `PushT` 的 Direct 成功率（约 `83%–86%`）明显低于 `Cube`/`Reacher`/`TwoRoom`（`97%–100%`）。上面每一种机制都能解释一部分：绕路导致意图不对齐、割迹附近模式翻转、接触切换破坏动态条件、演示数据本身多峰。哪一种占主导，**目前只是假设**，正是实验 1–3 要分清楚的。

<!-- WIDGET:riemann-chord-lab -->

## 6. 沿光滑性谱系往外推：机器人 → CAD → 语言

把 §4 的两个条件当尺子：

| | 机器人连续控制 | CAD（B-rep） | 自然语言 |
| --- | --- | --- | --- |
| 动态转移 | 连续、局部光滑（接触处例外） | 参数连续，但拓扑会跳（倒角吞边、穿孔亏格 `+1`） | 离散 token，改一个词语义可以翻转 |
| 静态插值 | 两状态之间插值仍是合法状态 | B-rep 图之间插值无意义；SDF/深度图可以 | 两句话之间插值几乎不对应任何句子 |
| 「潜空间做减法」 | 适合（长程绕路需补子目标） | 直接套用会崩 | 只在低维单概念子空间成立（steering vector） |

越往右，动态条件越先崩，而**动态条件是编码器修不了的**。所以出路不是更好的正则，而是换状态表示，或者干脆退回离散符号。

### 6.1 CAD：分层，而不是硬套

B-rep 上的建模操作（Sketch → Extrude → Fillet → Boolean）是离散、强非交换、带长程引用（拓扑命名问题）的符号系统，结构上更像**写程序**，天然是 LLM 的主场。纯 LLM 的短板则是**空间盲**：语法对，几何差 5 mm、一拉伸就自相交。

合理的分工：

- **LLM / VLM**：选建模原语、定操作顺序、生成参数化代码；
- **连续几何代理**（多视角 `RGB + Depth + Normal`、SDF 等，配 SADL 防止小倒角被背景淹没）：在这里动态条件重新成立，可以借 INTACT 的思路做局部参数修正或候选排序；
- **CAD 内核**（headless OCCT / CadQuery）：执行、报错、渲染回传，充当 Guarded 模式里那个零成本校验器。

CAD 引擎可以无限合成 `(几何, 操作, 几何')` 轨迹，这是机器人领域没有的数据优势。但 goal 分支要用短窗口子目标（如未来 2–6 步），因为「先抽壳还是先打孔」这类顺序分岔正是 §5.3 最先失效的地方。

### 6.2 欧拉算子能不能救 B-rep？

欧拉算子（MEV、MEF、KEMR……）把拓扑变化拆成原子、局部、可逆的步骤，每步守恒 $V - E + F - R = 2(S - G)$，构成一个**广群（groupoid）**：每个操作都有逆，但只在特定上下文里可用。B-rep 从「不可预测的拓扑灾难」变成了「规整的离散状态机」，单步变化有界。

但它仍是离散的：没有「0.01 次 MEV」，就没有切空间，动态条件依然不成立。要连续，必须给新边、新面附上连续尺度（长度从 0 长到 $L$），这等于把几何请回来，得到一个**分层流形（stratified manifold）**：层内光滑，层间就是拓扑跳变。比较现实的用法是把欧拉算子当 LLM 的底层微指令集，保证每一步拓扑合法。

## 7. 反过来：从 LLM 里抠出一块光滑的几何子空间

语言在 token 层面两个条件都不满足，但这不意味着 LLM 内部没有光滑结构。对 CAD 来说最理想的是：文本本身就带着几何信息——残差流里存在一个低维子空间，像 JEPA 潜空间一样连续光滑，在里面做几何运算能直接对应到生成结果的变化（steering）。

不训练整个模型也可以先验证，按成本从低到高：

1. **探测（只读）**：用参数化 CAD 变体（同一零件连续改尺寸、位置、角度）喂冻结模型，逐层做 linear probe / CCA / Procrustes，看几何信息集中在哪一层、有效秩多高、插值是否平滑；
2. **DAS（可写）**：只训练一个正交旋转 $R$，用交换干预（把样本 A 的子空间换成样本 B 的，要求输出变成 B 的代码）逼出**因果**子空间，而不只是相关子空间；
3. **LoReFT**：更轻量的低秩版本，适合「外部连续信号 → 内部子空间 steering」；
4. **SAE**：如果几何特征是叠加态，先用稀疏自编码器拆成单义特征。

最大的坑是**可读 ≠ 可写**：探测准确率 99% 的方向，加回残差流后模型可能完全无视。另一条铁律：冻结模型只能「解锁」已经学到的几何，第 1 步探测就很差的话，旋转矩阵救不回来。

## 8. 待做实验（可证伪）

| # | 实验 | 检验的是 |
| --- | --- | --- |
| 1 | 在 `PushT` 沿轨迹统计 $\cos\angle(z_g - z_s,\ z_{s+1} - z_s)$，看 Direct 失败是否集中在低余弦区段 | §3 意图对齐 / §5.1 |
| 2 | 把失败轨迹按状态聚类，区分割迹附近模式翻转、接触切换、演示多峰 | §5.2 / §4.2 / §5.5 |
| 3 | 按任务分开统计轨迹内两两夹角，对比全 batch 的 $\cos Z$；检查 `Reacher` 周期关节是否嵌成闭环 | §5.4 |
| 4 | 输入消融：裸弦 $m$、切向投影 $m_\perp$、显式 $\log_{z_s}(z_g)$、直接拼接 $[z_s; z_g]$，比较样本效率（若 §3 成立，大数据下应趋同） | §3 信息等价 |
| 5 | 测量 $J_\Phi$ 在可控子空间上的最小奇异值，与 `erank(Z)` 对比其预测力 | §4.1 |
| 6 | CadQuery 合成多视角增量建模序列，验证 SADL 对小倒角/盲孔有效秩的保留与 Top-K 内核校验对合法率的提升 | §6.1 |
| 7 | 在强代码模型上逐层 probe 参数化 CAD 变体，再决定是否上 DAS | §7 |

## 附录 A：合法速度在切空间，弦一般不在

设物理状态流形 $\mathcal{M}$ 为 $m$ 维，编码 $\Phi: \mathcal{M} \to \mathbb{R}^d$ 是光滑嵌入，像为 $\mathcal{N} = \Phi(\mathcal{M})$。由正则值定理，在 $z_t$ 附近存在 $d - m$ 个独立约束 $F(z) = 0$ 刻画 $\mathcal{N}$，$DF(z_t)$ 满行秩。对任意合法轨迹 $c(\tau) \subset \mathcal{N}$，$F(c(\tau)) \equiv 0$，求导：

$$
DF(z_t)\, \dot{c}(0) = 0 \implies \dot{c}(0) \in (N_{z_t}\mathcal{N})^\perp = T_{z_t}\mathcal{N}.
$$

反之，带法向分量的方向一步就冲出 $\mathcal{N}$。单位球 $F(z) = \Vert z \Vert^2 - 1$ 上，弦 $m = z_g - z_t$ 满足

$$
DF(z_t)\, m = 2(\langle z_t, z_g \rangle - 1) = 2(\cos\theta - 1) < 0,
$$

只要 $z_g \ne z_t$ 就带法向分量。它的切向投影

$$
m_\perp = m - \langle m, z_t \rangle z_t = z_g - \cos\theta \, z_t = \sin\theta \cdot u_{\text{tangent}}
$$

在 $\theta < \pi$ 时方向恰为测地线方向，与对数映射 $\log_{z_t}(z_g) = \frac{\theta}{\sin\theta} m_\perp$ 只差标量。平坦流形上弦就在切空间里；弯曲越大（第二基本形式 $\mathrm{II}$ 越大），有限步长下弦的法向偏差 $\tfrac12 \mathrm{II}(\dot z, \dot z)\Delta t^2$ 越大。

## 附录 B：局部逆动力学的秩条件

记 $B(s_t) = J_\rho(s_t)\, J_{\tilde\psi, a}(s_t)$（动作 → 物理切向量），$M = J_\Phi B$。由隐函数定理，存在光滑局部逆 $a = G(z, \Delta z / \Delta t)$ 的必要条件是：$\Phi$ 对因果状态单射，且 $\operatorname{rank} M(s_t) = \dim\mathcal{A}$。由 $\operatorname{rank}(J_\Phi B) \le \min(\operatorname{rank} J_\Phi, \operatorname{rank} B)$：

- $\operatorname{rank} B = \dim\mathcal{A}$：不同动作必须产生不同物理变化，动作不能落在当前状态的稳定子里（「推空气」）——动态条件；
- $J_\Phi$ 在 $\operatorname{Im} B$ 上单射：编码不能丢掉任何可控自由度——静态条件。

逆映射的 Lipschitz 常数由 $\Vert M^\dagger \Vert = 1/\sigma_{\min}(M)$ 决定，而

$$
\sigma_{\min}(M) \ \ge\ \sigma_{\min}\big(J_\Phi|_{\operatorname{Im} B}\big)\cdot \sigma_{\min}(B).
$$

注意出现的是 $J_\Phi$ **限制在可控子空间上**的最小奇异值，而不是全局的 $\sigma_{\min}(J_\Phi)$：$J_\Phi$ 在无关方向上再小也不影响逆映射。常见的写法 $\Vert M^\dagger \Vert \ge 1/(\sigma_{\min}(J_\Phi)\Vert B \Vert)$ 一般不成立。

## 附录 C：BCH 与交换子累积

$K$ 步小动作复合 $g_K \cdots g_1 = \exp(\Omega)$，$g_i = \exp(\xi_i \Delta t)$，由 BCH / Magnus 展开：

$$
\Omega = \sum_{i} \xi_i \Delta t + \frac{1}{2}\sum_{i < j} [\xi_j, \xi_i]\, \Delta t^2 + O(K^3 \Delta t^3).
$$

$K = 1$ 时没有跨步交换子，误差只是步内高阶小量；$K$ 步时交换子项共 $\binom{K}{2}$ 个，按 $O(K^2 \Delta t^2)$ 累积。这里的定理是对物理李群 $G$ 成立的；要传导到潜空间差量上，还需要 §4 的两个条件（编码光滑、转移光滑）作为桥梁。
