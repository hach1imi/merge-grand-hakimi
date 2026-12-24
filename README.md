# 合成大基米 · Merge Grand Hakimi（Demo v0.1）

纯前端零依赖、开箱即玩的摸鱼 Web 小游戏 **《合成大基米》（Merge Grand Hakimi）**（哈基米 × Astra × 千问 11 级进化合成）。资源全量压缩至约 `158 KB`，无任何外部 CDN 依赖，可直接部署到 **GitHub Pages** 或 **Cloudflare Pages**。

## 特性

- **11 级进化链**：小鱼干 → 烤珍珠 → 薄荷星晶 → 打盹千问 → 阿巴 Astra → 委屈哈基米 → 奶茶千问 → 星光 Astra → 反重力基米 → 暴走哈气米 → **究极星辉大基米**（两只满级相撞触发 +500 超新星清场）。
- **职场保命标配**：
  - **默认静音**（绝不突然外放音效社死，可手动点击右上角开启 WebAudio 合成音效）；
  - **一键老板键（`Esc` / `` ` ``）**：0.01 秒切换为逼真的「CI Pipeline Monitor」构建监控面板，自动暂停游戏并同步替换浏览器标签页标题与图标；
  - **全端操作**：鼠标点击、触屏拖动松手，或单手键盘 `←`/`→`/`A`/`D` + `Space` 隐蔽游玩。
- **反重力摇一摇**：每局赠送 1 次救场晃盆技能；本地 `localStorage` 自动保存最高分。

## 快速上线（零构建步骤）

### 方式一：GitHub Pages
1. 在 GitHub 新建一个公开仓库并推送本目录全部文件到 `main` 分支；
2. 打开仓库 **Settings → Pages → Source** 选择 **`Deploy from a branch`**，分支选 `main` / `/(root)`，点击 **Save**；
3. 等待约 30 秒即可通过 `https://hach1imi.github.io/merge-grand-hakimi/` 直接打开游玩。

### 方式二：Cloudflare Pages（免费支持私有仓库）
1. 登录 Cloudflare Dashboard → **Workers & Pages → Create → Pages → Connect to Git**；
2. 选择本仓库（Private 私有仓库同样免费），**Build command 留空**，Output directory 填 `.`，点击 **Save and Deploy**；
3. 自动分配 `https://<项目名>.pages.dev`，后续绑定自定义域名也只需后台点一下 **Custom domains**。
